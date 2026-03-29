using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace TccMateus.QuestClient
{
    public class PokerApiClientBehaviour : MonoBehaviour
    {
        [SerializeField] private QuestClientConfig config;

        public void SendPlay(PlayRequestDto request, Action<PlayResponseDto> onSuccess, Action<string> onError)
        {
            if (config == null)
            {
                onError?.Invoke("QuestClientConfig não configurado.");
                return;
            }

            StartCoroutine(SendPlayRoutine(request, onSuccess, onError));
        }

        private IEnumerator SendPlayRoutine(PlayRequestDto request, Action<PlayResponseDto> onSuccess, Action<string> onError)
        {
            var url = config.PlayUrl;
            var json = JsonUtility.ToJson(request);
            var bodyRaw = Encoding.UTF8.GetBytes(json);

            using (var www = new UnityWebRequest(url, UnityWebRequest.kHttpVerbPOST))
            {
                www.uploadHandler = new UploadHandlerRaw(bodyRaw);
                www.downloadHandler = new DownloadHandlerBuffer();
                www.SetRequestHeader("Content-Type", "application/json");
                www.timeout = config.requestTimeoutSeconds;

                yield return www.SendWebRequest();

                if (www.result != UnityWebRequest.Result.Success)
                {
                    onError?.Invoke($"Erro HTTP: {www.responseCode} - {www.error}");
                    yield break;
                }

                var responseJson = www.downloadHandler.text;
                if (string.IsNullOrWhiteSpace(responseJson))
                {
                    onError?.Invoke("Resposta vazia da API.");
                    yield break;
                }

                PlayResponseDto response = null;
                try
                {
                    response = JsonUtility.FromJson<PlayResponseDto>(responseJson);
                }
                catch (Exception ex)
                {
                    onError?.Invoke($"Falha ao parsear JSON: {ex.Message}");
                    yield break;
                }

                onSuccess?.Invoke(response);
            }
        }
    }
}
