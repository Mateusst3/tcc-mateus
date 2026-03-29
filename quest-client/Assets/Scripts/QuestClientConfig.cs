using UnityEngine;

namespace TccMateus.QuestClient
{
    [CreateAssetMenu(fileName = "QuestClientConfig", menuName = "TccMateus/Quest Client Config")]
    public class QuestClientConfig : ScriptableObject
    {
        [Header("API")]
        [Tooltip("Base URL da API, ex: http://192.168.100.57:8080")]
        public string apiBaseUrl = "http://192.168.100.57:8080";

        [Tooltip("Endpoint relativo para a jogada")]
        public string playEndpoint = "/api/play";

        [Header("Timeouts")]
        [Range(1, 30)]
        public int requestTimeoutSeconds = 10;

        public string PlayUrl => string.IsNullOrWhiteSpace(apiBaseUrl)
            ? playEndpoint
            : apiBaseUrl.TrimEnd('/') + playEndpoint;
    }
}
