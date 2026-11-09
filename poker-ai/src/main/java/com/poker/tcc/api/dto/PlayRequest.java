package com.poker.tcc.api.dto;

import java.util.List;
import java.math.BigDecimal;

public class PlayRequest {

    private List<CardDto> hand;
    private List<CardDto> community;
    private String heroPlayerId;
    private List<ActionHistoryDto> history;
    private Integer opponentsInHand;
    private BigDecimal potSize;
    private BigDecimal amountToCall;

    public List<CardDto> getHand() {
        return hand;
    }

    public void setHand(List<CardDto> hand) {
        this.hand = hand;
    }

    public List<CardDto> getCommunity() {
        return community;
    }

    public void setCommunity(List<CardDto> community) {
        this.community = community;
    }

    public String getHeroPlayerId() {
        return heroPlayerId;
    }

    public void setHeroPlayerId(String heroPlayerId) {
        this.heroPlayerId = heroPlayerId;
    }

    public List<ActionHistoryDto> getHistory() {
        return history;
    }

    public void setHistory(List<ActionHistoryDto> history) {
        this.history = history;
    }

    public Integer getOpponentsInHand() { return opponentsInHand; }

    public void setOpponentsInHand(Integer opponentsInHand) { this.opponentsInHand = opponentsInHand; }

    public BigDecimal getPotSize() { return potSize; }

    public void setPotSize(BigDecimal potSize) { this.potSize = potSize; }

    public BigDecimal getAmountToCall() { return amountToCall; }

    public void setAmountToCall(BigDecimal amountToCall) { this.amountToCall = amountToCall; }
}
