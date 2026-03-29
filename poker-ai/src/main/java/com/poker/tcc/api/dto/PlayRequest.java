package com.poker.tcc.api.dto;

import java.util.List;

public class PlayRequest {

    private List<CardDto> hand;
    private List<CardDto> community;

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
}
