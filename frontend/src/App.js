import React, { useState, useEffect, useRef } from "react";
import "./App.css";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Components
const MoodSelector = ({ onMoodSubmit, userInfo }) => {
  const [selectedMood, setSelectedMood] = useState(0);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const moodOptions = [
    { value: 1, label: "Muy mal", emoji: "😞", color: "bg-red-500" },
    { value: 2, label: "Mal", emoji: "😔", color: "bg-orange-500" },
    { value: 3, label: "Regular", emoji: "😐", color: "bg-yellow-500" },
    { value: 4, label: "Bien", emoji: "🙂", color: "bg-blue-500" },
    { value: 5, label: "Excelente", emoji: "😄", color: "bg-green-500" }
  ];

  const handleSubmit = async () => {
    if (!selectedMood || !userInfo) return;
    
    setIsSubmitting(true);
    try {
      await axios.post(`${API}/mood`, {
        user_id: userInfo.id,
        mood_score: selectedMood,
        mood_description: moodOptions.find(m => m.value === selectedMood).label,
        notes: notes
      });
      onMoodSubmit();
    } catch (error) {
      console.error("Error submitting mood:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
        <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
          ¿Cómo te encuentras hoy?
        </h2>
        
        <div className="grid grid-cols-5 gap-3 mb-6">
          {moodOptions.map((mood) => (
            <button
              key={mood.value}
              onClick={() => setSelectedMood(mood.value)}
              className={`p-4 rounded-lg text-center transition-all duration-200 transform hover:scale-105 ${
                selectedMood === mood.value
                  ? `${mood.color} text-white shadow-lg scale-105`
                  : "bg-gray-100 hover:bg-gray-200"
              }`}
            >
              <div className="text-2xl mb-1">{mood.emoji}</div>
              <div className="text-xs font-medium">{mood.value}</div>
            </button>
          ))}
        </div>
        
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Notas adicionales (opcional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
            rows="3"
            placeholder="¿Algo específico que quieras compartir sobre tu día?"
          />
        </div>
        
        <button
          onClick={handleSubmit}
          disabled={!selectedMood || isSubmitting}
          className="w-full bg-teal-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-teal-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          {isSubmitting ? "Guardando..." : "Guardar mi estado de ánimo"}
        </button>
      </div>
    </div>
  );
};

const ChatInterface = ({ userInfo }) => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(() => `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Welcome message
    setMessages([{
      id: "welcome",
      text: "¡Hola! Soy Serena, tu asistente de apoyo emocional. Estoy aquí para escucharte y acompañarte. ¿Cómo te sientes hoy?",
      isUser: false,
      timestamp: new Date()
    }]);
  }, []);

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading || !userInfo) return;

    const userMessage = {
      id: Date.now(),
      text: inputMessage,
      isUser: true,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage("");
    setIsLoading(true);

    try {
      const response = await axios.post(`${API}/chat`, {
        user_id: userInfo.id,
        session_id: sessionId,
        message: inputMessage
      });

      const aiMessage = {
        id: Date.now() + 1,
        text: response.data.response,
        isUser: false,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error("Error sending message:", error);
      const errorMessage = {
        id: Date.now() + 1,
        text: "Lo siento, ha ocurrido un error. Por favor intenta de nuevo.",
        isUser: false,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.isUser ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                message.isUser
                  ? "bg-teal-600 text-white"
                  : "bg-gray-200 text-gray-800"
              }`}
            >
              <p className="text-sm">{message.text}</p>
              <p className="text-xs opacity-70 mt-1">
                {message.timestamp.toLocaleTimeString()}
              </p>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-200 text-gray-800 max-w-xs lg:max-w-md px-4 py-2 rounded-lg">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{animationDelay: "0.1s"}}></div>
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{animationDelay: "0.2s"}}></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <div className="border-t p-4">
        <div className="flex space-x-2">
          <textarea
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Escribe tu mensaje aquí..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 resize-none"
            rows="2"
            disabled={isLoading}
          />
          <button
            onClick={sendMessage}
            disabled={!inputMessage.trim() || isLoading}
            className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
};

const SupportResources = () => {
  const [resources, setResources] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  const categories = [
    { key: "all", label: "Todos" },
    { key: "breathing", label: "Respiración" },
    { key: "meditation", label: "Meditación" },
    { key: "articles", label: "Artículos" },
    { key: "crisis", label: "Crisis" }
  ];

  useEffect(() => {
    fetchResources();
  }, [selectedCategory]);

  const fetchResources = async () => {
    try {
      const url = selectedCategory === "all" 
        ? `${API}/resources` 
        : `${API}/resources?category=${selectedCategory}`;
      const response = await axios.get(url);
      setResources(response.data);
    } catch (error) {
      console.error("Error fetching resources:", error);
    } finally {
      setLoading(false);
    }
  };

  const initializeResources = async () => {
    try {
      await axios.post(`${API}/init-resources`);
      fetchResources();
    } catch (error) {
      console.error("Error initializing resources:", error);
    }
  };

  useEffect(() => {
    // Initialize resources on first load if empty
    if (resources.length === 0 && !loading) {
      initializeResources();
    }
  }, [resources.length, loading]);

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Recursos de Apoyo</h2>
      
      <div className="flex flex-wrap gap-2 mb-6">
        {categories.map((category) => (
          <button
            key={category.key}
            onClick={() => setSelectedCategory(category.key)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              selectedCategory === category.key
                ? "bg-teal-600 text-white"
                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
            }`}
          >
            {category.label}
          </button>
        ))}
      </div>
      
      {loading ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Cargando recursos...</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {resources.map((resource) => (
            <div key={resource.id} className="bg-white rounded-lg shadow-md p-6 border-l-4 border-teal-500">
              <h3 className="text-lg font-semibold text-gray-800 mb-2">{resource.title}</h3>
              <p className="text-gray-600 mb-3">{resource.description}</p>
              <div className="bg-gray-50 p-3 rounded text-sm whitespace-pre-line">
                {resource.content}
              </div>
              <span className="inline-block mt-3 px-2 py-1 bg-teal-100 text-teal-800 text-xs rounded-full">
                {resource.category}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const MoodTracker = ({ userInfo }) => {
  const [moodHistory, setMoodHistory] = useState([]);
  const [moodTrend, setMoodTrend] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userInfo) {
      fetchMoodData();
    }
  }, [userInfo]);

  const fetchMoodData = async () => {
    try {
      const [historyResponse, trendResponse] = await Promise.all([
        axios.get(`${API}/mood/${userInfo.id}?days=7`),
        axios.get(`${API}/mood/${userInfo.id}/trend`)
      ]);
      
      setMoodHistory(historyResponse.data);
      setMoodTrend(trendResponse.data);
    } catch (error) {
      console.error("Error fetching mood data:", error);
    } finally {
      setLoading(false);
    }
  };

  const getMoodEmoji = (score) => {
    const emojis = { 1: "😞", 2: "😔", 3: "😐", 4: "🙂", 5: "😄" };
    return emojis[score] || "😐";
  };

  const getMoodColor = (score) => {
    const colors = { 
      1: "bg-red-100 text-red-800", 
      2: "bg-orange-100 text-orange-800", 
      3: "bg-yellow-100 text-yellow-800", 
      4: "bg-blue-100 text-blue-800", 
      5: "bg-green-100 text-green-800" 
    };
    return colors[score] || "bg-gray-100 text-gray-800";
  };

  if (loading) {
    return (
      <div className="p-6 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div>
        <p className="mt-2 text-gray-600">Cargando datos...</p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Seguimiento de Ánimo</h2>
      
      {moodTrend && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">Resumen de Tendencia</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-teal-600">{moodTrend.average}</p>
              <p className="text-sm text-gray-600">Promedio General</p>
            </div>
            <div className="text-center">
              <p className={`text-lg font-semibold ${
                moodTrend.trend === 'improving' ? 'text-green-600' :
                moodTrend.trend === 'declining' ? 'text-red-600' : 'text-blue-600'
              }`}>
                {moodTrend.trend === 'improving' ? '📈 Mejorando' :
                 moodTrend.trend === 'declining' ? '📉 Declinando' : '➖ Estable'}
              </p>
              <p className="text-sm text-gray-600">Tendencia</p>
            </div>
            <div className="text-center">
              {moodTrend.alert && (
                <div className="bg-red-100 text-red-800 px-3 py-2 rounded-lg">
                  <p className="font-semibold">⚠️ Alerta</p>
                  <p className="text-sm">Considera buscar apoyo</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold mb-4">Historial Reciente</h3>
        {moodHistory.length === 0 ? (
          <p className="text-gray-600 text-center py-8">
            No hay registros de ánimo aún. ¡Comienza registrando cómo te sientes hoy!
          </p>
        ) : (
          <div className="space-y-3">
            {moodHistory.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <span className="text-2xl">{getMoodEmoji(entry.mood_score)}</span>
                  <div>
                    <p className="font-medium">{entry.mood_description}</p>
                    {entry.notes && <p className="text-sm text-gray-600">{entry.notes}</p>}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`px-2 py-1 rounded-full text-xs ${getMoodColor(entry.mood_score)}`}>
                    {entry.mood_score}/5
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(entry.timestamp).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const EmergencySection = ({ userInfo }) => {
  const [showAlert, setShowAlert] = useState(false);
  const [alertResponse, setAlertResponse] = useState(null);

  const triggerEmergencyAlert = async () => {
    try {
      const response = await axios.post(`${API}/emergency-alert?user_id=${userInfo.id}`);
      setAlertResponse(response.data);
      setShowAlert(true);
    } catch (error) {
      console.error("Error triggering emergency alert:", error);
    }
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Apoyo de Emergencia</h2>
      
      <div className="bg-red-50 border-l-4 border-red-500 p-6 mb-6">
        <h3 className="text-lg font-semibold text-red-800 mb-2">
          ¿Necesitas ayuda inmediata?
        </h3>
        <p className="text-red-700 mb-4">
          Si estás pasando por una crisis o tienes pensamientos de autolesión, no estás solo. 
          Hay personas esperando para ayudarte.
        </p>
        <button
          onClick={triggerEmergencyAlert}
          className="bg-red-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-red-700 transition-colors"
        >
          🚨 Buscar Ayuda Ahora
        </button>
      </div>
      
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold mb-4">Recursos de Crisis 24/7</h3>
        <div className="space-y-4">
          <div className="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg">
            <span className="text-2xl">📞</span>
            <div>
              <p className="font-semibold">Línea Nacional de Prevención del Suicidio</p>
              <p className="text-blue-600 font-mono">988</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3 p-3 bg-green-50 rounded-lg">
            <span className="text-2xl">💬</span>
            <div>
              <p className="font-semibold">Línea de Crisis por Texto</p>
              <p className="text-green-600">Envía <strong>HOME</strong> al <strong>741741</strong></p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3 p-3 bg-red-50 rounded-lg">
            <span className="text-2xl">🚨</span>
            <div>
              <p className="font-semibold">Emergencias</p>
              <p className="text-red-600 font-mono">911</p>
            </div>
          </div>
        </div>
      </div>
      
      {showAlert && alertResponse && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Ayuda Activada</h3>
            <p className="text-gray-600 mb-4">{alertResponse.message}</p>
            
            <div className="space-y-2 mb-4">
              {alertResponse.crisis_resources.map((resource, index) => (
                <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                  <span className="text-sm font-medium">{resource.name}</span>
                  <span className="text-sm text-blue-600 font-mono">{resource.phone}</span>
                </div>
              ))}
            </div>
            
            <button
              onClick={() => setShowAlert(false)}
              className="w-full bg-teal-600 text-white py-2 px-4 rounded-lg hover:bg-teal-700 transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// Main App Component
function App() {
  const [currentView, setCurrentView] = useState("home");
  const [showMoodCheck, setShowMoodCheck] = useState(false);
  const [userInfo, setUserInfo] = useState(null);
  const [lastMoodCheck, setLastMoodCheck] = useState(null);

  // Initialize user
  useEffect(() => {
    initializeUser();
    checkDailyMoodEntry();
  }, []);

  const initializeUser = async () => {
    // For demo purposes, create a default user
    // In a real app, this would be handled by authentication
    let user = localStorage.getItem("serenity_user");
    if (!user) {
      try {
        const response = await axios.post(`${API}/users`, {
          name: "Usuario",
          email: "usuario@serenity.app"
        });
        user = response.data;
        localStorage.setItem("serenity_user", JSON.stringify(user));
      } catch (error) {
        console.error("Error creating user:", error);
        return;
      }
    } else {
      user = JSON.parse(user);
    }
    setUserInfo(user);
  };

  const checkDailyMoodEntry = () => {
    const lastCheck = localStorage.getItem("last_mood_check");
    const today = new Date().toDateString();
    
    if (lastCheck !== today) {
      setTimeout(() => setShowMoodCheck(true), 2000); // Show after 2 seconds
    }
  };

  const handleMoodSubmit = () => {
    const today = new Date().toDateString();
    localStorage.setItem("last_mood_check", today);
    setShowMoodCheck(false);
    setLastMoodCheck(today);
  };

  const menuItems = [
    { key: "home", label: "Inicio", icon: "🏠" },
    { key: "chat", label: "Chat", icon: "💬" },
    { key: "mood", label: "Mi Ánimo", icon: "📊" },
    { key: "resources", label: "Recursos", icon: "📚" },
    { key: "emergency", label: "Emergencia", icon: "🚨" },
  ];

  const renderCurrentView = () => {
    switch (currentView) {
      case "chat":
        return <ChatInterface userInfo={userInfo} />;
      case "mood":
        return <MoodTracker userInfo={userInfo} />;
      case "resources":
        return <SupportResources />;
      case "emergency":
        return <EmergencySection userInfo={userInfo} />;
      default:
        return (
          <div className="p-6">
            {/* Hero Section */}
            <div className="bg-gradient-to-r from-teal-500 to-blue-600 rounded-2xl text-white p-8 mb-8">
              <div className="flex flex-col md:flex-row items-center">
                <div className="flex-1 mb-6 md:mb-0">
                  <h1 className="text-3xl md:text-4xl font-bold mb-4">
                    Bienvenido a SerenityApp
                  </h1>
                  <p className="text-xl opacity-90 mb-6">
                    Tu compañero de apoyo emocional disponible 24/7
                  </p>
                  <button
                    onClick={() => setCurrentView("chat")}
                    className="bg-white text-teal-600 px-6 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors"
                  >
                    Comenzar a Chatear
                  </button>
                </div>
                <div className="flex-1 text-center">
                  <img 
                    src="https://images.unsplash.com/photo-1507408167442-88d2ef62e386?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2NDJ8MHwxfHNlYXJjaHwyfHxtZW50YWwlMjBoZWFsdGh8ZW58MHx8fHRlYWx8MTc1NTEzNzczNXww&ixlib=rb-4.1.0&q=85"
                    alt="Peaceful mindfulness"
                    className="rounded-xl shadow-lg max-w-full h-auto"
                  />
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <button
                onClick={() => setCurrentView("chat")}
                className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow text-center"
              >
                <div className="text-3xl mb-2">💬</div>
                <h3 className="font-semibold text-gray-800">Chat de Apoyo</h3>
                <p className="text-sm text-gray-600">Habla con Serena, tu asistente de IA</p>
              </button>

              <button
                onClick={() => setShowMoodCheck(true)}
                className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow text-center"
              >
                <div className="text-3xl mb-2">📊</div>
                <h3 className="font-semibold text-gray-800">Registrar Ánimo</h3>
                <p className="text-sm text-gray-600">¿Cómo te sientes hoy?</p>
              </button>

              <button
                onClick={() => setCurrentView("resources")}
                className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow text-center"
              >
                <div className="text-3xl mb-2">📚</div>
                <h3 className="font-semibold text-gray-800">Recursos</h3>
                <p className="text-sm text-gray-600">Material de apoyo y ejercicios</p>
              </button>

              <button
                onClick={() => setCurrentView("emergency")}
                className="bg-red-50 p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow text-center border-2 border-red-200"
              >
                <div className="text-3xl mb-2">🚨</div>
                <h3 className="font-semibold text-red-800">Emergencia</h3>
                <p className="text-sm text-red-600">Ayuda inmediata disponible</p>
              </button>
            </div>

            {/* Welcome Message */}
            <div className="bg-white rounded-xl shadow-md p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">
                Un espacio seguro para ti
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <img 
                    src="https://images.unsplash.com/photo-1710631245967-579e5a5bf021?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NjZ8MHwxfHNlYXJjaHwzfHx3ZWxsbmVzc3xlbnwwfHx8dGVhbHwxNzU1MTM3NzQxfDA&ixlib=rb-4.1.0&q=85"
                    alt="Wellness"
                    className="rounded-lg w-full h-48 object-cover"
                  />
                </div>
                <div>
                  <p className="text-gray-600 mb-4">
                    SerenityApp está diseñada para brindarte apoyo emocional personalizado. 
                    Aquí puedes expresar tus sentimientos sin juicio, acceder a recursos de 
                    bienestar mental y obtener ayuda cuando más la necesites.
                  </p>
                  <ul className="space-y-2 text-sm text-gray-600">
                    <li className="flex items-center">
                      <span className="text-green-500 mr-2">✓</span>
                      Chat con IA especializada en apoyo emocional
                    </li>
                    <li className="flex items-center">
                      <span className="text-green-500 mr-2">✓</span>
                      Seguimiento diario de tu estado de ánimo
                    </li>
                    <li className="flex items-center">
                      <span className="text-green-500 mr-2">✓</span>
                      Recursos de bienestar y técnicas de manejo
                    </li>
                    <li className="flex items-center">
                      <span className="text-green-500 mr-2">✓</span>
                      Acceso a ayuda de emergencia 24/7
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-teal-600 rounded-full flex items-center justify-center">
                <span className="text-white font-bold text-lg">S</span>
              </div>
              <h1 className="text-xl font-bold text-gray-800">SerenityApp</h1>
            </div>
            {userInfo && (
              <div className="text-sm text-gray-600">
                Hola, {userInfo.name} 👋
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto flex">
        {/* Sidebar Navigation */}
        <nav className="w-64 bg-white shadow-sm min-h-screen">
          <div className="p-4">
            <ul className="space-y-2">
              {menuItems.map((item) => (
                <li key={item.key}>
                  <button
                    onClick={() => setCurrentView(item.key)}
                    className={`w-full flex items-center space-x-3 px-4 py-3 text-left rounded-lg transition-colors ${
                      currentView === item.key
                        ? "bg-teal-100 text-teal-700 font-medium"
                        : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <span className="text-xl">{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        {/* Main Content */}
        <main className="flex-1 min-h-screen">
          {renderCurrentView()}
        </main>
      </div>

      {/* Daily Mood Check Modal */}
      {showMoodCheck && (
        <MoodSelector onMoodSubmit={handleMoodSubmit} userInfo={userInfo} />
      )}
    </div>
  );
}

export default App;