package io.dave.engine.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDateTime;

public class SimpleChatResponse {
    
    @JsonProperty("response")
    private String response;
    
    @JsonProperty("sessionId")
    private String sessionId;
    
    @JsonProperty("timestamp")
    private LocalDateTime timestamp;
    
    @JsonProperty("processingTimeMs")
    private Long processingTimeMs;
    
    @JsonProperty("requiresHumanAssistance")
    private Boolean requiresHumanAssistance;

    /** True only for the automatic greeting sent when the WebSocket opens (not for chat replies). */
    @JsonProperty("welcome")
    private boolean welcome;
    
    public SimpleChatResponse() {
        this.timestamp = LocalDateTime.now();
        this.requiresHumanAssistance = false;
    }
    
    public SimpleChatResponse(String response, String sessionId) {
        this();
        this.response = response;
        this.sessionId = sessionId;
    }
    
    // Getters and Setters
    public String getResponse() {
        return response;
    }
    
    public void setResponse(String response) {
        this.response = response;
    }
    
    public String getSessionId() {
        return sessionId;
    }
    
    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }
    
    public LocalDateTime getTimestamp() {
        return timestamp;
    }
    
    public void setTimestamp(LocalDateTime timestamp) {
        this.timestamp = timestamp;
    }
    
    public Long getProcessingTimeMs() {
        return processingTimeMs;
    }
    
    public void setProcessingTimeMs(Long processingTimeMs) {
        this.processingTimeMs = processingTimeMs;
    }
    
    public Boolean getRequiresHumanAssistance() {
        return requiresHumanAssistance;
    }
    
    public void setRequiresHumanAssistance(Boolean requiresHumanAssistance) {
        this.requiresHumanAssistance = requiresHumanAssistance;
    }

    public boolean isWelcome() {
        return welcome;
    }

    public void setWelcome(boolean welcome) {
        this.welcome = welcome;
    }
}