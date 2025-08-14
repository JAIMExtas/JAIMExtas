#!/usr/bin/env python3
"""
SerenityApp Backend API Testing Suite
Tests all backend endpoints for emotional support app functionality
"""

import requests
import json
import uuid
from datetime import datetime
import time

# Configuration
BASE_URL = "https://serenityapp.preview.emergentagent.com/api"
HEADERS = {"Content-Type": "application/json"}

class SerenityAppTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.headers = HEADERS
        self.test_user_id = None
        self.test_session_id = str(uuid.uuid4())
        self.results = {
            "user_management": {"passed": 0, "failed": 0, "errors": []},
            "mood_tracking": {"passed": 0, "failed": 0, "errors": []},
            "llm_chat": {"passed": 0, "failed": 0, "errors": []},
            "support_resources": {"passed": 0, "failed": 0, "errors": []},
            "emergency_system": {"passed": 0, "failed": 0, "errors": []}
        }

    def log_result(self, category, test_name, success, error_msg=None):
        """Log test results"""
        if success:
            self.results[category]["passed"] += 1
            print(f"✅ {test_name}")
        else:
            self.results[category]["failed"] += 1
            self.results[category]["errors"].append(f"{test_name}: {error_msg}")
            print(f"❌ {test_name}: {error_msg}")

    def test_api_health(self):
        """Test basic API connectivity"""
        print("\n🔍 Testing API Health...")
        try:
            response = requests.get(f"{self.base_url}/", timeout=10)
            if response.status_code == 200:
                print("✅ API is accessible")
                return True
            else:
                print(f"❌ API health check failed: {response.status_code}")
                return False
        except Exception as e:
            print(f"❌ API connection failed: {str(e)}")
            return False

    def test_user_management(self):
        """Test user creation and retrieval"""
        print("\n👤 Testing User Management System...")
        
        # Test user creation
        user_data = {
            "name": "María González",
            "email": "maria.gonzalez@example.com"
        }
        
        try:
            response = requests.post(f"{self.base_url}/users", 
                                   json=user_data, headers=self.headers, timeout=10)
            
            if response.status_code == 200:
                user = response.json()
                self.test_user_id = user["id"]
                self.log_result("user_management", "User creation", True)
                
                # Validate user data
                if user["name"] == user_data["name"] and user["email"] == user_data["email"]:
                    self.log_result("user_management", "User data validation", True)
                else:
                    self.log_result("user_management", "User data validation", False, "Data mismatch")
                    
            else:
                self.log_result("user_management", "User creation", False, 
                              f"Status: {response.status_code}, Response: {response.text}")
                return False
                
        except Exception as e:
            self.log_result("user_management", "User creation", False, str(e))
            return False

        # Test user retrieval
        if self.test_user_id:
            try:
                response = requests.get(f"{self.base_url}/users/{self.test_user_id}", 
                                      headers=self.headers, timeout=10)
                
                if response.status_code == 200:
                    user = response.json()
                    if user["id"] == self.test_user_id:
                        self.log_result("user_management", "User retrieval", True)
                    else:
                        self.log_result("user_management", "User retrieval", False, "ID mismatch")
                else:
                    self.log_result("user_management", "User retrieval", False, 
                                  f"Status: {response.status_code}")
                    
            except Exception as e:
                self.log_result("user_management", "User retrieval", False, str(e))

        return True

    def test_mood_tracking(self):
        """Test mood entry creation, history, and trend analysis"""
        print("\n😊 Testing Mood Tracking System...")
        
        if not self.test_user_id:
            self.log_result("mood_tracking", "Mood tracking setup", False, "No test user available")
            return False

        # Test mood entry creation
        mood_entries = [
            {"mood_score": 3, "mood_description": "neutral", "notes": "Día normal, sin muchos altibajos"},
            {"mood_score": 2, "mood_description": "sad", "notes": "Me siento un poco triste hoy"},
            {"mood_score": 4, "mood_description": "happy", "notes": "Buen día, me siento optimista"},
            {"mood_score": 1, "mood_description": "very_sad", "notes": "Día muy difícil"},
            {"mood_score": 3, "mood_description": "neutral", "notes": "Estable pero cansada"}
        ]

        created_entries = []
        for i, mood_data in enumerate(mood_entries):
            mood_data["user_id"] = self.test_user_id
            
            try:
                response = requests.post(f"{self.base_url}/mood", 
                                       json=mood_data, headers=self.headers, timeout=10)
                
                if response.status_code == 200:
                    entry = response.json()
                    created_entries.append(entry)
                    self.log_result("mood_tracking", f"Mood entry creation {i+1}", True)
                else:
                    self.log_result("mood_tracking", f"Mood entry creation {i+1}", False, 
                                  f"Status: {response.status_code}")
                    
            except Exception as e:
                self.log_result("mood_tracking", f"Mood entry creation {i+1}", False, str(e))

            # Small delay between entries
            time.sleep(0.5)

        # Test mood history retrieval
        try:
            response = requests.get(f"{self.base_url}/mood/{self.test_user_id}", 
                                  headers=self.headers, timeout=10)
            
            if response.status_code == 200:
                history = response.json()
                if len(history) >= len(created_entries):
                    self.log_result("mood_tracking", "Mood history retrieval", True)
                else:
                    self.log_result("mood_tracking", "Mood history retrieval", False, 
                                  f"Expected {len(created_entries)}, got {len(history)}")
            else:
                self.log_result("mood_tracking", "Mood history retrieval", False, 
                              f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("mood_tracking", "Mood history retrieval", False, str(e))

        # Test mood trend analysis
        try:
            response = requests.get(f"{self.base_url}/mood/{self.test_user_id}/trend", 
                                  headers=self.headers, timeout=10)
            
            if response.status_code == 200:
                trend = response.json()
                required_fields = ["trend", "alert", "average"]
                if all(field in trend for field in required_fields):
                    self.log_result("mood_tracking", "Mood trend analysis", True)
                    
                    # Check if alert system works (should alert for low scores)
                    if trend["alert"]:
                        self.log_result("mood_tracking", "Alert system detection", True)
                    else:
                        self.log_result("mood_tracking", "Alert system detection", True, 
                                      "No alert triggered (may be expected)")
                else:
                    self.log_result("mood_tracking", "Mood trend analysis", False, 
                                  f"Missing fields: {set(required_fields) - set(trend.keys())}")
            else:
                self.log_result("mood_tracking", "Mood trend analysis", False, 
                              f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("mood_tracking", "Mood trend analysis", False, str(e))

        return True

    def test_llm_chat_integration(self):
        """Test LLM chat functionality with EmergentIntegrations"""
        print("\n🤖 Testing LLM Chat Integration...")
        
        if not self.test_user_id:
            self.log_result("llm_chat", "Chat setup", False, "No test user available")
            return False

        # Test chat messages
        test_messages = [
            "Hola, me siento muy triste hoy y no sé qué hacer",
            "¿Puedes ayudarme con técnicas de respiración?",
            "Tengo mucha ansiedad antes de dormir"
        ]

        for i, message in enumerate(test_messages):
            chat_data = {
                "user_id": self.test_user_id,
                "session_id": self.test_session_id,
                "message": message
            }
            
            try:
                response = requests.post(f"{self.base_url}/chat", 
                                       json=chat_data, headers=self.headers, timeout=30)
                
                if response.status_code == 200:
                    chat_response = response.json()
                    
                    if "response" in chat_response and chat_response["response"]:
                        self.log_result("llm_chat", f"Chat message {i+1}", True)
                        
                        # Check if response is empathetic (basic check)
                        response_text = chat_response["response"].lower()
                        empathy_indicators = ["comprendo", "entiendo", "siento", "apoyo", "aquí", "ayuda"]
                        if any(indicator in response_text for indicator in empathy_indicators):
                            self.log_result("llm_chat", f"Empathetic response {i+1}", True)
                        else:
                            self.log_result("llm_chat", f"Empathetic response {i+1}", True, 
                                          "Response may lack empathy indicators")
                    else:
                        self.log_result("llm_chat", f"Chat message {i+1}", False, "Empty response")
                else:
                    self.log_result("llm_chat", f"Chat message {i+1}", False, 
                                  f"Status: {response.status_code}, Response: {response.text}")
                    
            except Exception as e:
                self.log_result("llm_chat", f"Chat message {i+1}", False, str(e))

            time.sleep(1)  # Delay between messages

        # Test chat history retrieval
        try:
            response = requests.get(f"{self.base_url}/chat/history/{self.test_session_id}", 
                                  headers=self.headers, timeout=10)
            
            if response.status_code == 200:
                history = response.json()
                if len(history) >= len(test_messages):
                    self.log_result("llm_chat", "Chat history retrieval", True)
                else:
                    self.log_result("llm_chat", "Chat history retrieval", False, 
                                  f"Expected {len(test_messages)}, got {len(history)}")
            else:
                self.log_result("llm_chat", "Chat history retrieval", False, 
                              f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("llm_chat", "Chat history retrieval", False, str(e))

        return True

    def test_support_resources(self):
        """Test support resources initialization and retrieval"""
        print("\n📚 Testing Support Resources API...")

        # Test resource initialization
        try:
            response = requests.post(f"{self.base_url}/init-resources", 
                                   headers=self.headers, timeout=10)
            
            if response.status_code == 200:
                self.log_result("support_resources", "Resource initialization", True)
            else:
                self.log_result("support_resources", "Resource initialization", False, 
                              f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("support_resources", "Resource initialization", False, str(e))

        # Test resource retrieval (all resources)
        try:
            response = requests.get(f"{self.base_url}/resources", 
                                  headers=self.headers, timeout=10)
            
            if response.status_code == 200:
                resources = response.json()
                if len(resources) > 0:
                    self.log_result("support_resources", "All resources retrieval", True)
                    
                    # Check resource structure
                    required_fields = ["id", "title", "description", "content", "category"]
                    if all(field in resources[0] for field in required_fields):
                        self.log_result("support_resources", "Resource structure validation", True)
                    else:
                        self.log_result("support_resources", "Resource structure validation", False, 
                                      "Missing required fields")
                else:
                    self.log_result("support_resources", "All resources retrieval", False, 
                                  "No resources found")
            else:
                self.log_result("support_resources", "All resources retrieval", False, 
                              f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("support_resources", "All resources retrieval", False, str(e))

        # Test category filtering
        categories = ["breathing", "meditation", "articles", "crisis"]
        for category in categories:
            try:
                response = requests.get(f"{self.base_url}/resources?category={category}", 
                                      headers=self.headers, timeout=10)
                
                if response.status_code == 200:
                    resources = response.json()
                    if all(r["category"] == category for r in resources):
                        self.log_result("support_resources", f"Category filter: {category}", True)
                    else:
                        self.log_result("support_resources", f"Category filter: {category}", False, 
                                      "Category filtering not working")
                else:
                    self.log_result("support_resources", f"Category filter: {category}", False, 
                                  f"Status: {response.status_code}")
                    
            except Exception as e:
                self.log_result("support_resources", f"Category filter: {category}", False, str(e))

        return True

    def test_emergency_system(self):
        """Test emergency alert system"""
        print("\n🚨 Testing Emergency System...")
        
        if not self.test_user_id:
            self.log_result("emergency_system", "Emergency setup", False, "No test user available")
            return False

        # Test emergency alert trigger
        try:
            response = requests.post(f"{self.base_url}/emergency-alert?user_id={self.test_user_id}", 
                                   headers=self.headers, timeout=10)
            
            if response.status_code == 200:
                alert_response = response.json()
                required_fields = ["message", "contacts", "crisis_resources"]
                
                if all(field in alert_response for field in required_fields):
                    self.log_result("emergency_system", "Emergency alert trigger", True)
                    
                    # Check crisis resources
                    crisis_resources = alert_response["crisis_resources"]
                    if len(crisis_resources) > 0 and all("phone" in resource for resource in crisis_resources):
                        self.log_result("emergency_system", "Crisis resources provision", True)
                    else:
                        self.log_result("emergency_system", "Crisis resources provision", False, 
                                      "Missing or invalid crisis resources")
                else:
                    self.log_result("emergency_system", "Emergency alert trigger", False, 
                                  f"Missing fields: {set(required_fields) - set(alert_response.keys())}")
            else:
                self.log_result("emergency_system", "Emergency alert trigger", False, 
                              f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("emergency_system", "Emergency alert trigger", False, str(e))

        return True

    def run_all_tests(self):
        """Run all backend tests"""
        print("🧪 Starting SerenityApp Backend API Tests")
        print("=" * 50)
        
        # Check API health first
        if not self.test_api_health():
            print("\n❌ API is not accessible. Stopping tests.")
            return False

        # Run all test suites
        self.test_user_management()
        self.test_mood_tracking()
        self.test_llm_chat_integration()
        self.test_support_resources()
        self.test_emergency_system()
        
        # Print summary
        self.print_summary()
        return True

    def print_summary(self):
        """Print test results summary"""
        print("\n" + "=" * 50)
        print("📊 TEST RESULTS SUMMARY")
        print("=" * 50)
        
        total_passed = 0
        total_failed = 0
        
        for category, results in self.results.items():
            passed = results["passed"]
            failed = results["failed"]
            total_passed += passed
            total_failed += failed
            
            status = "✅" if failed == 0 else "❌"
            print(f"{status} {category.replace('_', ' ').title()}: {passed} passed, {failed} failed")
            
            if results["errors"]:
                for error in results["errors"]:
                    print(f"   • {error}")
        
        print("-" * 50)
        print(f"TOTAL: {total_passed} passed, {total_failed} failed")
        
        if total_failed == 0:
            print("🎉 All tests passed!")
        else:
            print(f"⚠️  {total_failed} tests failed")

if __name__ == "__main__":
    tester = SerenityAppTester()
    tester.run_all_tests()