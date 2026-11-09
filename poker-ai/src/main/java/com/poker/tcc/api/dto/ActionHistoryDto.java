package com.poker.tcc.api.dto;

import java.math.BigDecimal;

public class ActionHistoryDto {

    private String playerId;
    private BettingStreet street;
    private PokerAction action;
    private BigDecimal amount;

    public String getPlayerId() {
        return playerId;
    }

    public void setPlayerId(String playerId) {
        this.playerId = playerId;
    }

    public BettingStreet getStreet() {
        return street;
    }

    public void setStreet(BettingStreet street) {
        this.street = street;
    }

    public PokerAction getAction() {
        return action;
    }

    public void setAction(PokerAction action) {
        this.action = action;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }
}
