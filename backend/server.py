from fastapi import FastAPI, APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
import json
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai import OpenAIChat

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI(title="SerenityApp - Emotional Support API", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    current_session_id: Optional[str] = None

class UserCreate(BaseModel):
    name: str
    email: str

class MoodEntry(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    mood_score: int  # 1-5 scale
    mood_description: str
    notes: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class MoodEntryCreate(BaseModel):
    user_id: str
    mood_score: int
    mood_description: str
    notes: Optional[str] = None

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    user_id: str
    message: str
    response: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    is_user: bool = True

class ChatRequest(BaseModel):
    user_id: str
    session_id: str
    message: str

class SupportResource(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    content: str
    category: str  # "breathing", "meditation", "crisis", "articles"
    created_at: datetime = Field(default_factory=datetime.utcnow)

class EmergencyContact(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    contact_type: str  # "therapist", "friend", "family", "crisis_line"
    name: str
    phone: str
    email: Optional[str] = None

class EmergencyContactCreate(BaseModel):
    user_id: str
    contact_type: str
    name: str
    phone: str
    email: Optional[str] = None

# LLM Chat Setup
EMERGENT_API_KEY = os.environ.get('EMERGENT_LLM_KEY')

def get_ai_chat(session_id: str):
    system_message = """Eres Serena, un asistente de apoyo emocional especializado en ayudar a personas que sufren de depresión. Tu rol es:

1. Brindar apoyo emocional empático y comprensivo
2. Escuchar activamente y validar los sentimientos
3. Ofrecer técnicas de manejo del estrés y ansiedad
4. Sugerir ejercicios de respiración y mindfulness
5. Detectar si la persona está en crisis y sugerir buscar ayuda profesional

IMPORTANTE:
- Siempre responde con empatía y comprensión
- No diagnostiques ni des consejos médicos
- Si detectas ideación suicida o crisis grave, recomienda contactar profesionales
- Usa un tono cálido, comprensivo y esperanzador
- Responde en español
- Mantén las respuestas concisas pero significativas"""
    
    return LlmChat(
        api_key=EMERGENT_API_KEY,
        session_id=session_id,
        system_message=system_message
    ).with_model("openai", "gpt-4o-mini")

# API Routes
@api_router.get("/")
async def root():
    return {"message": "SerenityApp API - Apoyo emocional disponible 24/7"}

# User management
@api_router.post("/users", response_model=User)
async def create_user(user_data: UserCreate):
    user = User(**user_data.dict())
    await db.users.insert_one(user.dict())
    return user

@api_router.get("/users/{user_id}", response_model=User)
async def get_user(user_id: str):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return User(**user)

# Mood tracking
@api_router.post("/mood", response_model=MoodEntry)
async def create_mood_entry(mood_data: MoodEntryCreate):
    mood = MoodEntry(**mood_data.dict())
    await db.mood_entries.insert_one(mood.dict())
    return mood

@api_router.get("/mood/{user_id}", response_model=List[MoodEntry])
async def get_mood_history(user_id: str, days: int = 30):
    start_date = datetime.utcnow() - timedelta(days=days)
    mood_entries = await db.mood_entries.find({
        "user_id": user_id,
        "timestamp": {"$gte": start_date}
    }).sort("timestamp", -1).to_list(100)
    return [MoodEntry(**entry) for entry in mood_entries]

@api_router.get("/mood/{user_id}/trend")
async def get_mood_trend(user_id: str):
    # Get last 14 days of mood data
    start_date = datetime.utcnow() - timedelta(days=14)
    mood_entries = await db.mood_entries.find({
        "user_id": user_id,
        "timestamp": {"$gte": start_date}
    }).sort("timestamp", -1).to_list(50)
    
    if len(mood_entries) < 3:
        return {"trend": "insufficient_data", "alert": False, "average": 0}
    
    scores = [entry["mood_score"] for entry in mood_entries]
    average = sum(scores) / len(scores)
    
    # Check for concerning trends
    recent_scores = scores[:5]  # Last 5 entries
    recent_average = sum(recent_scores) / len(recent_scores)
    
    alert = recent_average <= 2.0  # Alert if recent average is 2 or below
    
    if recent_average > average + 0.5:
        trend = "improving"
    elif recent_average < average - 0.5:
        trend = "declining"
    else:
        trend = "stable"
    
    return {
        "trend": trend,
        "alert": alert,
        "average": round(average, 1),
        "recent_average": round(recent_average, 1)
    }

# Chat functionality
@api_router.post("/chat")
async def chat_with_ai(chat_request: ChatRequest):
    try:
        # Initialize AI chat
        ai_chat = get_ai_chat(chat_request.session_id)
        
        # Create user message
        user_message = UserMessage(text=chat_request.message)
        
        # Get AI response
        response = await ai_chat.send_message(user_message)
        
        # Save chat message to database
        chat_message = ChatMessage(
            session_id=chat_request.session_id,
            user_id=chat_request.user_id,
            message=chat_request.message,
            response=response,
            is_user=True
        )
        await db.chat_messages.insert_one(chat_message.dict())
        
        return {"response": response, "session_id": chat_request.session_id}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error en el chat: {str(e)}")

@api_router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str, limit: int = 50):
    messages = await db.chat_messages.find({
        "session_id": session_id
    }).sort("timestamp", -1).limit(limit).to_list(limit)
    return [ChatMessage(**msg) for msg in messages]

# Support resources
@api_router.get("/resources", response_model=List[SupportResource])
async def get_support_resources(category: Optional[str] = None):
    filter_query = {}
    if category:
        filter_query["category"] = category
    
    resources = await db.support_resources.find(filter_query).to_list(100)
    return [SupportResource(**resource) for resource in resources]

# Emergency contacts
@api_router.post("/emergency-contacts", response_model=EmergencyContact)
async def create_emergency_contact(contact_data: EmergencyContactCreate):
    contact = EmergencyContact(**contact_data.dict())
    await db.emergency_contacts.insert_one(contact.dict())
    return contact

@api_router.get("/emergency-contacts/{user_id}", response_model=List[EmergencyContact])
async def get_emergency_contacts(user_id: str):
    contacts = await db.emergency_contacts.find({"user_id": user_id}).to_list(100)
    return [EmergencyContact(**contact) for contact in contacts]

@api_router.post("/emergency-alert")
async def trigger_emergency_alert(user_id: str):
    # Log emergency alert
    alert_data = {
        "user_id": user_id,
        "timestamp": datetime.utcnow(),
        "type": "emergency_button"
    }
    await db.emergency_alerts.insert_one(alert_data)
    
    # Get user's emergency contacts
    contacts = await db.emergency_contacts.find({"user_id": user_id}).to_list(100)
    
    return {
        "message": "Alerta de emergencia activada",
        "contacts": contacts,
        "crisis_resources": [
            {"name": "Línea de Crisis 24/7", "phone": "1-800-273-8255"},
            {"name": "Emergencias", "phone": "911"},
            {"name": "Salud Mental México", "phone": "800-911-2000"}
        ]
    }

# Initialize default support resources
@api_router.post("/init-resources")
async def initialize_resources():
    default_resources = [
        {
            "title": "Ejercicio de Respiración 4-7-8",
            "description": "Técnica simple para reducir ansiedad y estrés",
            "content": "1. Inhala por 4 segundos\n2. Mantén la respiración por 7 segundos\n3. Exhala por 8 segundos\n4. Repite 4 veces",
            "category": "breathing"
        },
        {
            "title": "Meditación de 5 Minutos",
            "description": "Meditación guiada para principiantes",
            "content": "Siéntate cómodamente, cierra los ojos y enfócate en tu respiración. Cuando tu mente divague, regresa gentilmente al momento presente.",
            "category": "meditation"
        },
        {
            "title": "Cómo Manejar Pensamientos Negativos",
            "description": "Estrategias para cambiar patrones de pensamiento",
            "content": "1. Identifica el pensamiento\n2. Cuestiónalo: ¿Es real? ¿Es útil?\n3. Reemplázalo con algo más balanceado\n4. Practica autocompasión",
            "category": "articles"
        },
        {
            "title": "Números de Crisis",
            "description": "Contactos de emergencia para momentos difíciles",
            "content": "Línea Nacional de Prevención del Suicidio: 988\nTexto de Crisis: Envía HOME al 741741\nEmergencias: 911",
            "category": "crisis"
        }
    ]
    
    for resource_data in default_resources:
        resource = SupportResource(**resource_data)
        await db.support_resources.insert_one(resource.dict())
    
    return {"message": "Recursos inicializados correctamente"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()