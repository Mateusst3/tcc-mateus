package com.poker.tcc.api.dto;

public class PlayResponse {

    private String action;
    private String reason;
    private AnalysisResultDto analysis;

    public PlayResponse() {
    }

    public PlayResponse(String action, String reason) {
        this(action, reason, null);
    }

    public PlayResponse(String action, String reason, AnalysisResultDto analysis) {
        this.action = action;
        this.reason = reason;
        this.analysis = analysis;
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

    public AnalysisResultDto getAnalysis() { return analysis; }

    public void setAnalysis(AnalysisResultDto analysis) { this.analysis = analysis; }
}
