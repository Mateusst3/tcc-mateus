package com.poker.tcc.api.dto;

import java.util.List;

public class AnalysisResultDto {
    private String handCategory;
    private List<String> draws;
    private Double equity;
    private String equityStatus;
    private Double potOdds;
    private String potOddsStatus;
    private Integer opponentsInHand;
    private Integer sampleCount;
    private OpponentRangeSummaryDto opponentRangeSummary;

    public AnalysisResultDto() { }

    public AnalysisResultDto(String handCategory, List<String> draws, Double equity, String equityStatus,
                             Double potOdds, String potOddsStatus, Integer opponentsInHand, Integer sampleCount) {
        this(handCategory, draws, equity, equityStatus, potOdds, potOddsStatus,
                opponentsInHand, sampleCount, null);
    }

    public AnalysisResultDto(String handCategory, List<String> draws, Double equity, String equityStatus,
                             Double potOdds, String potOddsStatus, Integer opponentsInHand, Integer sampleCount,
                             OpponentRangeSummaryDto opponentRangeSummary) {
        this.handCategory = handCategory;
        this.draws = draws;
        this.equity = equity;
        this.equityStatus = equityStatus;
        this.potOdds = potOdds;
        this.potOddsStatus = potOddsStatus;
        this.opponentsInHand = opponentsInHand;
        this.sampleCount = sampleCount;
        this.opponentRangeSummary = opponentRangeSummary;
    }

    public String getHandCategory() { return handCategory; }
    public void setHandCategory(String handCategory) { this.handCategory = handCategory; }
    public List<String> getDraws() { return draws; }
    public void setDraws(List<String> draws) { this.draws = draws; }
    public Double getEquity() { return equity; }
    public void setEquity(Double equity) { this.equity = equity; }
    public String getEquityStatus() { return equityStatus; }
    public void setEquityStatus(String equityStatus) { this.equityStatus = equityStatus; }
    public Double getPotOdds() { return potOdds; }
    public void setPotOdds(Double potOdds) { this.potOdds = potOdds; }
    public String getPotOddsStatus() { return potOddsStatus; }
    public void setPotOddsStatus(String potOddsStatus) { this.potOddsStatus = potOddsStatus; }
    public Integer getOpponentsInHand() { return opponentsInHand; }
    public void setOpponentsInHand(Integer opponentsInHand) { this.opponentsInHand = opponentsInHand; }
    public Integer getSampleCount() { return sampleCount; }
    public void setSampleCount(Integer sampleCount) { this.sampleCount = sampleCount; }
    public OpponentRangeSummaryDto getOpponentRangeSummary() { return opponentRangeSummary; }
    public void setOpponentRangeSummary(OpponentRangeSummaryDto opponentRangeSummary) { this.opponentRangeSummary = opponentRangeSummary; }
}
