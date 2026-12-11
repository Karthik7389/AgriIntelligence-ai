"""AI Analyst router."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from app.state import state
from app.services.ai_analyst import ask
from app.services.bootstrap import ensure_data_loaded

router = APIRouter(prefix="/api/ai", tags=["ai"])


class AskRequest(BaseModel):
    question: str
    crop: Optional[str] = None
    state: Optional[str] = None


@router.post("/ask")
async def ask_ai(req: AskRequest):
    ensure_data_loaded()
    if state.integrated_df is None:
        raise HTTPException(400, "Data not loaded. Call /api/data/load-demo first.")
    result = ask(
        question=req.question,
        integrated_df=state.integrated_df,
        training_results=state.training_results,
        crop=req.crop,
        state=req.state,
    )
    return result
