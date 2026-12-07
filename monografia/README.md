# Monografia (TCC)

Trabalho de Conclusão de Curso de Mateus Silva Teixeira, do Bacharelado em Sistemas de Informação da UFSC, formatado com abnTeX2.

Orientador: Prof. Dr. Maicon Rafael Zatelli.
Banca: Prof. Dr. Alexandre Gonçalves Silva e Prof.ª Dr.ª Jerusa Marchi.

## Compilação

Na pasta `monografia/`, com [Tectonic](https://tectonic-typesetting.github.io/):

```sh
tectonic -X compile main.tex
```

O Tectonic baixa os pacotes necessários, inclusive o abnTeX2, e gera `main.pdf` nesta pasta. O documento usa XeTeX (`fontspec`).

O PDF compilado não faz parte do repositório. Arquivos auxiliares (`*.aux`, `*.log`, `*.toc` e semelhantes) também não devem ser versionados.

## Registro das alterações da banca

O arquivo [`alteracoes.md`](alteracoes.md) descreve, comentário por comentário, o que mudou entre o rascunho enviado à banca e esta versão final.

Esse registro foi escrito sobre a pasta de trabalho original (`latex/` e `work/build.py`). Neste repositório a fonte está em `monografia/`: `main.tex` é o documento principal e os capítulos são `cap1-introducao.tex` a `cap7-conclusoes.tex`.

## Histórico

O commit anterior a esta versão guarda o texto do rascunho nos mesmos nomes de arquivo. A Fundamentação, que era o capítulo 3, está em `cap2-fundamentacao.tex`; a Metodologia, que era o capítulo 2, está em `cap3-metodologia.tex`. Assim, o diff de cada arquivo é a revisão daquele capítulo. No rascunho, `main.tex` ainda inclui a Metodologia antes da Fundamentação.
