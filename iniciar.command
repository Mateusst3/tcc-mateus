#!/bin/zsh
set -euo pipefail

cd "${0:A:h}"

if ! command -v docker >/dev/null 2>&1; then
  print "Instale o Docker Desktop antes de iniciar o Poker Assist."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  print "Abrindo o Docker Desktop…"
  open -a Docker
  for attempt in {1..60}; do
    if docker info >/dev/null 2>&1; then
      break
    fi
    sleep 2
  done
fi

if ! docker info >/dev/null 2>&1; then
  print "O Docker ainda não está pronto. Abra o Docker Desktop e tente novamente."
  exit 1
fi

docker compose up --build -d --wait --wait-timeout 180
print ""
print "Poker Assist iniciado:"
print "API Java + agentes: http://localhost:8080/health"
print "Reconhecimento de imagens: http://localhost:8000/docs"
print "No Docker Desktop, use os botões do grupo poker-assist para iniciar/parar tudo."
if [[ -t 0 ]]; then
  read -r "?Pressione Enter para fechar esta janela."
fi
