package io.dave.engine.websocket;

import io.dave.engine.model.SimpleChatRequest;
import io.dave.engine.model.SimpleChatResponse;
import io.dave.engine.service.RagChatService;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.websockets.next.OnOpen;
import io.quarkus.websockets.next.OnTextMessage;
import io.quarkus.websockets.next.OnClose;
import io.quarkus.websockets.next.OnError;
import io.quarkus.websockets.next.WebSocket;
import io.quarkus.websockets.next.WebSocketConnection;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

@WebSocket(path = "/api/chat/ws")
@ApplicationScoped
public class ChatWebSocket {

    @ConfigProperty(name = "dave.welcome.topic")
    String welcomeTopic;

    @ConfigProperty(name = "dave.helpdesk.phone")
    String helpDeskPhoneNumber;

    @Inject
    Logger logger;

    @Inject
    RagChatService ragChatService;

    @Inject
    ObjectMapper objectMapper;

    @OnOpen
    public String onOpen(WebSocketConnection connection) {
        String sessionId = connection.id();
        logger.infof("WebSocket connection opened: %s", sessionId);
        
        try {
            SimpleChatResponse welcome = new SimpleChatResponse();
            welcome.setResponse("Hello! I'm here to help you with " + welcomeTopic + " support questions. How can I assist you today?");
            welcome.setSessionId(sessionId);
            welcome.setRequiresHumanAssistance(false);
            welcome.setWelcome(true);

            return objectMapper.writeValueAsString(welcome);
        } catch (Exception e) {
            logger.errorf(e, "Error creating welcome message: %s", e.getMessage());
            return "{\"response\":\"Welcome! How can I help you?\",\"sessionId\":\"" + sessionId + "\"}";
        }
    }

    @OnTextMessage
    public String onMessage(String message, WebSocketConnection connection) {
        String sessionId = connection.id();
        logger.infof("Received message from session %s: %s", sessionId, message);

        if (!connection.isOpen()) {
            logger.warnf("Ignoring message for closed session %s", sessionId);
            return null;
        }

        try {

            // Parse incoming message
            @SuppressWarnings("null")
            SimpleChatRequest request = objectMapper.readValue(message, SimpleChatRequest.class);
            request.setSessionId(sessionId);
            
            long startTime = System.currentTimeMillis();

            // Get AI response with memory - blocking operations now work!
            String aiResponse = ragChatService.chatWithMemory(sessionId, request.getMessage());
            int responseChars = aiResponse == null ? 0 : aiResponse.length();
            if (responseChars == 0) {
                logger.warnf(
                        "Model returned empty content for session %s after %dms "
                                + "(common when max-tokens is too low for thinking+answer)",
                        sessionId,
                        System.currentTimeMillis() - startTime);
                aiResponse = "I wasn't able to generate a complete answer just now. "
                        + "Please try again, or ask a more specific question.";
            }

            if (!connection.isOpen()) {
                logger.warnf(
                        "Session %s closed after %dms waiting on model; dropping response",
                        sessionId,
                        System.currentTimeMillis() - startTime);
                return null;
            }
            
            // Build response
            SimpleChatResponse response = new SimpleChatResponse();
            response.setResponse(aiResponse);
            response.setSessionId(sessionId);
            response.setProcessingTimeMs(System.currentTimeMillis() - startTime);
            response.setRequiresHumanAssistance(false);
            
            logger.infof(
                    "Sent response to session %s in %dms (%d chars)",
                    sessionId,
                    response.getProcessingTimeMs(),
                    responseChars);
            
            return objectMapper.writeValueAsString(response);
            
        } catch (Exception e) {
            logger.errorf(e, "Error processing message: %s", e.getMessage());

            if (!connection.isOpen()) {
                return null;
            }
            
            try {
                SimpleChatResponse errorResponse = new SimpleChatResponse();
                errorResponse.setResponse("I'm experiencing technical difficulties. " +
                                        "Please call " + helpDeskPhoneNumber + " for immediate assistance.");
                errorResponse.setSessionId(sessionId);
                errorResponse.setRequiresHumanAssistance(true);
                
                return objectMapper.writeValueAsString(errorResponse);
            } catch (Exception jsonError) {
                logger.errorf(jsonError, "Error creating error response: %s", jsonError.getMessage());
                return "{\"response\":\"Service temporarily unavailable. Please call " + helpDeskPhoneNumber + ".\",\"sessionId\":\"" + sessionId + "\"}";
            }
        }
    }

    @OnClose
    public void onClose(WebSocketConnection connection) {
        String sessionId = connection.id();
        logger.infof("WebSocket connection closed: %s", sessionId);
    }

    @OnError
    public void onError(WebSocketConnection connection, Throwable throwable) {
        String sessionId = connection.id();
        // Client/proxy closes are common after idle tabs or mid-flight drops; avoid ERROR spam.
        if (throwable instanceof io.vertx.core.http.HttpClosedException
                || (throwable.getMessage() != null && throwable.getMessage().contains("Connection was closed"))) {
            logger.infof("WebSocket session %s closed remotely: %s", sessionId, throwable.getMessage());
            return;
        }
        logger.errorf(throwable, "WebSocket error for session %s: %s", sessionId, throwable.getMessage());
    }
}