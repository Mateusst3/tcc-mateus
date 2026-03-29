package com.poker.tcc.api.dto;

public class PlayResponse {

    private String action;
    private String reason;

    public PlayResponse() {
    }

    public PlayResponse(String action, String reason) {
        this.action = action;
        this.reason = reason;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }
}
