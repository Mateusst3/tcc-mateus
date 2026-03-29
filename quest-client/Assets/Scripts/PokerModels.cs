using System;
using System.Collections.Generic;

namespace TccMateus.QuestClient
{
    [Serializable]
    public class CardDto
    {
        public Rank rank;
        public Suit suit;

        public CardDto(Rank rank, Suit suit)
        {
            this.rank = rank;
            this.suit = suit;
        }
    }

    [Serializable]
    public class PlayRequestDto
    {
        public List<CardDto> hand = new List<CardDto>();
        public List<CardDto> community = new List<CardDto>();
    }

    [Serializable]
    public class PlayResponseDto
    {
        public string action;
        public string reason;
    }

    public enum Suit
    {
        SPADES,
        HEARTS,
        DIAMONDS,
        CLUBS
    }

    public enum Rank
    {
        TWO,
        THREE,
        FOUR,
        FIVE,
        SIX,
        SEVEN,
        EIGHT,
        NINE,
        TEN,
        JACK,
        QUEEN,
        KING,
        ACE
    }
}
