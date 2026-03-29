using UnityEngine;

namespace TccMateus.QuestClient
{
    public class SamplePlaySender : MonoBehaviour
    {
        [SerializeField] private PokerApiClientBehaviour apiClient;

        [Header("Sample Hand")]
        [SerializeField] private Rank hand1Rank = Rank.ACE;
        [SerializeField] private Suit hand1Suit = Suit.SPADES;
        [SerializeField] private Rank hand2Rank = Rank.KING;
        [SerializeField] private Suit hand2Suit = Suit.HEARTS;

        private void Start()
        {
            if (apiClient == null)
            {
                Debug.LogError("PokerApiClientBehaviour não configurado.");
                return;
            }

            var req = new PlayRequestDto();
            req.hand.Add(new CardDto(hand1Rank, hand1Suit));
            req.hand.Add(new CardDto(hand2Rank, hand2Suit));

            apiClient.SendPlay(req, OnSuccess, OnError);
        }

        private void OnSuccess(PlayResponseDto res)
        {
            Debug.Log($"Ação recomendada: {res?.action} | motivo: {res?.reason}");
        }

        private void OnError(string error)
        {
            Debug.LogError(error);
        }
    }
}
