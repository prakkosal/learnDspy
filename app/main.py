import os
from contextlib import redirect_stdout
from io import StringIO

import dspy
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

app = FastAPI(title="OpenAI Chat Sample", version="0.1.0")

_static_dir = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=_static_dir), name="static")


class ChatRequest(BaseModel):
    """Request payload for the `/chat` endpoint.

    Fields:
        message: User message to send to the model.
        system: Optional system instruction/prompt.
        model: Optional model name; supports provider-prefixed names like `openai/gpt-4o-mini`.
    """

    message: str = Field(min_length=1)
    system: str | None = None
    model: str | None = None


class ChatResponse(BaseModel):
    """Response payload returned by the `/chat` endpoint.

    Fields:
        model: Resolved model name used for the request.
        reply: Assistant reply text.
    """

    model: str
    reply: str


_chat = dspy.Predict("system, message -> reply")


class RunRequest(BaseModel):
    """Generic request payload used by most DSPy demo endpoints under `/api/*`.

    Fields:
        input: Main user input for the selected demo (question/topic/etc.).
        model: Optional model override.
        system: Optional system instruction/prompt.
        k: Optional retrieval/utility parameter (used by some demos like RAG/Multihop).
    """

    input: str = Field(min_length=1)
    model: str | None = None
    system: str | None = None
    k: int | None = None


class QAResponse(BaseModel):
    """Response payload for the Basic Q&A demo (`/api/qa`)."""

    model: str
    answer: str


class CoTResponse(BaseModel):
    """Response payload for the Chain-of-Thought demo (`/api/cot`)."""

    model: str
    answer: str
    reasoning: str


class TypedResponse(BaseModel):
    """Response payload for the typed prediction demo (`/api/typed`).

    The model is asked to produce a value that can be parsed as a `float`.
    """

    model: str
    answer: float


class RAGResponse(BaseModel):
    """Response payload for the simple RAG demo (`/api/rag`).

    Fields:
        response: Final answer generated from retrieved context.
        reasoning: Optional reasoning text from ChainOfThought.
        context: Retrieved snippets used to answer the question.
    """

    model: str
    response: str
    reasoning: str
    context: list[str]


class MultiHopResponse(BaseModel):
    """Response payload for the multihop reasoning demo (`/api/multihop`).

    Fields:
        subquestions: Sub-questions decomposed from the original question.
        contexts: Retrieved snippets used across sub-questions.
    """

    model: str
    answer: str
    reasoning: str
    subquestions: list[str]
    contexts: list[str]


class AssistantResponse(BaseModel):
    """Response payload for the Assistant/ReAct demo (`/api/assistant`).

    Fields:
        answer: Final assistant answer.
        trajectory: Optional tool-use trace (kept JSON-safe for the frontend).
    """

    model: str
    answer: str
    trajectory: object | None = None


class DataGenResponse(BaseModel):
    """Response payload for the data generation demo (`/api/data_generation`)."""

    model: str
    questions: list[str]


class TeleprompterResponse(BaseModel):
    """Response payload for the teleprompter (few-shot) demo (`/api/teleprompter`)."""

    model: str
    answer: str
    demos_used: int


class FineTuneResponse(BaseModel):
    """Response payload for the fine-tuning placeholder endpoint (`/api/fine_tuning`)."""

    message: str


class InspectHistoryResponse(BaseModel):
    """Response payload for `/api/inspect_history`.

    Fields:
        text: Pretty-printed output of `dspy.inspect_history(n=...)`.
    """

    text: str


def _require_openai_api_key() -> None:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is not set")


def _normalize_model_name(model: str) -> str:
    if "/" in model:
        return model
    return f"openai/{model}"


def _lm_from_request(model: str | None) -> dspy.LM:
    return dspy.LM(_resolved_model_name(model))


def _resolved_model_name(model: str | None) -> str:
    return _normalize_model_name(model or os.getenv("OPENAI_MODEL") or "openai/gpt-4o-mini")


_LOCAL_DOCS: list[dict[str, str]] = [
    {
        "title": "DSPy overview",
        "text": "DSPy is a framework for programming—not prompting—language models. You define signatures and modules like Predict, ChainOfThought, and ReAct.",
    },
    {
        "title": "FastAPI",
        "text": "FastAPI is a Python web framework for building APIs. It uses type hints, Pydantic models, and automatic OpenAPI docs.",
    },
    {
        "title": "Docker Compose",
        "text": "Docker Compose runs multi-container apps. You define services in a docker-compose.yml file and run them together.",
    },
]


def _simple_retrieve(query: str, k: int = 3) -> list[str]:
    words = {w.lower() for w in query.split() if w.strip()}

    def score(doc: dict[str, str]) -> int:
        hay = (doc.get("title", "") + " " + doc.get("text", "")).lower().split()
        return sum(1 for w in hay if w in words)

    ranked = sorted(_LOCAL_DOCS, key=score, reverse=True)
    top = ranked[: max(1, min(k, len(ranked)))]
    return [f"{d['title']}: {d['text']}" for d in top]


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/")
def index() -> FileResponse:
    return FileResponse(os.path.join(_static_dir, "index.html"))


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    try:
        _require_openai_api_key()
        model = _normalize_model_name(req.model or os.getenv("OPENAI_MODEL") or "openai/gpt-4o-mini")
        with dspy.context(lm=dspy.LM(model)):
            pred = _chat(system=req.system or "", message=req.message)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"OpenAI request failed: {e}")

    reply = getattr(pred, "reply", None) or ""
    return ChatResponse(model=model, reply=reply)


@app.post("/api/qa", response_model=QAResponse)
def api_qa(req: RunRequest) -> QAResponse:
    try:
        _require_openai_api_key()
        with dspy.context(lm=_lm_from_request(req.model)):
            qa = dspy.Predict("system, question -> answer")
            out = qa(system=req.system or "", question=req.input)
        return QAResponse(model=_resolved_model_name(req.model), answer=getattr(out, "answer", "") or "")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy QA failed: {e}")


@app.post("/api/cot", response_model=CoTResponse)
def api_cot(req: RunRequest) -> CoTResponse:
    try:
        _require_openai_api_key()
        with dspy.context(lm=_lm_from_request(req.model)):
            cot = dspy.ChainOfThought("system, question -> answer")
            out = cot(system=req.system or "", question=req.input)
        return CoTResponse(
            model=_resolved_model_name(req.model),
            answer=getattr(out, "answer", "") or "",
            reasoning=getattr(out, "reasoning", "") or "",
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy CoT failed: {e}")


@app.post("/api/typed", response_model=TypedResponse)
def api_typed(req: RunRequest) -> TypedResponse:
    try:
        _require_openai_api_key()
        with dspy.context(lm=_lm_from_request(req.model)):
            math = dspy.ChainOfThought("system, question -> answer: float")
            out = math(system=req.system or "", question=req.input)
        raw = getattr(out, "answer", 0.0)
        return TypedResponse(model=_resolved_model_name(req.model), answer=float(raw))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy typed prediction failed: {e}")


@app.post("/api/rag", response_model=RAGResponse)
def api_rag(req: RunRequest) -> RAGResponse:
    try:
        _require_openai_api_key()
        k = req.k or 3
        ctx = _simple_retrieve(req.input, k=k)
        with dspy.context(lm=_lm_from_request(req.model)):
            rag = dspy.ChainOfThought("system, context, question -> response")
            out = rag(system=req.system or "", context="\n\n".join(ctx), question=req.input)
        return RAGResponse(
            model=_resolved_model_name(req.model),
            response=getattr(out, "response", "") or "",
            reasoning=getattr(out, "reasoning", "") or "",
            context=ctx,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy RAG failed: {e}")


@app.post("/api/multihop", response_model=MultiHopResponse)
def api_multihop(req: RunRequest) -> MultiHopResponse:
    try:
        _require_openai_api_key()
        with dspy.context(lm=_lm_from_request(req.model)):
            decompose = dspy.ChainOfThought("system, question -> subquestions: list[str]")
            sub = decompose(system=req.system or "", question=req.input)
            sub_raw = getattr(sub, "subquestions", [])
            if isinstance(sub_raw, str):
                subqs = [s.strip(" -\t") for s in sub_raw.split("\n") if s.strip()]
            else:
                subqs = list(sub_raw or [])
            subqs = [s for s in subqs if isinstance(s, str) and s.strip()][:4]
            contexts: list[str] = []
            for q in subqs:
                contexts.extend(_simple_retrieve(q, k=req.k or 2))

            final = dspy.ChainOfThought("system, context, question -> answer")
            out = final(system=req.system or "", context="\n\n".join(contexts), question=req.input)

        return MultiHopResponse(
            model=_resolved_model_name(req.model),
            answer=getattr(out, "answer", "") or "",
            reasoning=getattr(out, "reasoning", "") or "",
            subquestions=subqs,
            contexts=contexts,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy multihop failed: {e}")


@app.post("/api/assistant", response_model=AssistantResponse)
def api_assistant(req: RunRequest) -> AssistantResponse:
    try:
        _require_openai_api_key()

        def search_local(query: str) -> str:
            return "\n\n".join(_simple_retrieve(query, k=req.k or 3))

        def calculator(expression: str) -> str:
            allowed = set("0123456789+-*/(). %")
            if any(c not in allowed for c in expression):
                return "Unsupported expression"
            try:
                return str(eval(expression, {"__builtins__": {}}, {}))
            except Exception:
                return "Error evaluating expression"

        question = req.input
        if req.system:
            question = f"{req.system}\n\n{req.input}"

        with dspy.context(lm=_lm_from_request(req.model)):
            agent = dspy.ReAct(signature="question -> answer", tools=[search_local, calculator], max_iters=5)
            out = agent(question=question)

        trajectory = getattr(out, "trajectory", None)
        if not isinstance(trajectory, (dict, list, str, int, float, bool, type(None))):
            trajectory = str(trajectory)

        return AssistantResponse(
            model=_resolved_model_name(req.model),
            answer=getattr(out, "answer", "") or "",
            trajectory=trajectory,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy assistant failed: {e}")


@app.post("/api/data_generation", response_model=DataGenResponse)
def api_data_generation(req: RunRequest) -> DataGenResponse:
    try:
        _require_openai_api_key()
        with dspy.context(lm=_lm_from_request(req.model)):
            gen = dspy.Predict("system, topic -> questions: list[str]")
            out = gen(system=req.system or "", topic=req.input)
        qs = list(getattr(out, "questions", []) or [])
        qs = [q for q in qs if isinstance(q, str) and q.strip()]
        return DataGenResponse(model=_resolved_model_name(req.model), questions=qs)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy data generation failed: {e}")


@app.post("/api/teleprompter", response_model=TeleprompterResponse)
def api_teleprompter(req: RunRequest) -> TeleprompterResponse:
    try:
        _require_openai_api_key()
        from dspy.teleprompt import LabeledFewShot

        with dspy.context(lm=_lm_from_request(req.model)):
            student = dspy.Predict("system, question -> answer")
            trainset = [
                dspy.Example(system="", question="What is 2+2?", answer="4").with_inputs("system", "question"),
                dspy.Example(system="", question="What is the capital of Japan?", answer="Tokyo").with_inputs("system", "question"),
            ]
            tp = LabeledFewShot(k=2)
            compiled = tp.compile(student=student, trainset=trainset)
            out = compiled(system=req.system or "", question=req.input)

        return TeleprompterResponse(
            model=_resolved_model_name(req.model),
            answer=getattr(out, "answer", "") or "",
            demos_used=2,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy teleprompter demo failed: {e}")


@app.get("/api/fine_tuning", response_model=FineTuneResponse)
def api_fine_tuning() -> FineTuneResponse:
    return FineTuneResponse(message="Fine-tuning demo is not implemented in this sample yet.")


@app.get("/api/inspect_history", response_model=InspectHistoryResponse)
def api_inspect_history(n: int = Query(default=5, ge=1, le=50)) -> InspectHistoryResponse:
    try:
        buf = StringIO()
        with redirect_stdout(buf):
            ret = dspy.inspect_history(n=n)

        text = ""
        if isinstance(ret, str):
            text = ret
        else:
            text = buf.getvalue()
            if not text and ret is not None:
                text = str(ret)

        return InspectHistoryResponse(text=text)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"DSPy inspect_history failed: {e}")
