package io.dave.engine.model;

import com.fasterxml.jackson.annotation.JsonProperty;

public class SimpleChatRequest {

    @JsonProperty("message")
    private String message;

    @JsonProperty("sessionId")
    private String sessionId;

    public SimpleChatRequest() {}

    public SimpleChatRequest(String message, String sessionId) {
        this.message = message;
        this.sessionId = sessionId;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getSessionId() {
        return sessionId;
    }

    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }
}
