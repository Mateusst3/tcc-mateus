package com.poker.tcc.api.dto;

public class OpponentRangeSummaryDto {
    private String strength;
    private String coverage;
    private Integer modeledOpponents;
    private Integer aggressiveActions;
    private Integer calls;

    public OpponentRangeSummaryDto() { }

    public OpponentRangeSummaryDto(String strength, String coverage, Integer modeledOpponents,
                                   Integer aggressiveActions, Integer calls) {
        this.strength = strength;
        this.coverage = coverage;
        this.modeledOpponents = modeledOpponents;
        this.aggressiveActions = aggressiveActions;
        this.calls = calls;
    }

    public String getStrength() { return strength; }
    public void setStrength(String strength) { this.strength = strength; }
    public String getCoverage() { return coverage; }
    public void setCoverage(String coverage) { this.coverage = coverage; }
    public Integer getModeledOpponents() { return modeledOpponents; }
    public void setModeledOpponents(Integer modeledOpponents) { this.modeledOpponents = modeledOpponents; }
    public Integer getAggressiveActions() { return aggressiveActions; }
    public void setAggressiveActions(Integer aggressiveActions) { this.aggressiveActions = aggressiveActions; }
    public Integer getCalls() { return calls; }
    public void setCalls(Integer calls) { this.calls = calls; }
}
