# Monografia em abnTeX2

Projeto LaTeX preparado para o TCC do Bacharelado em Sistemas de Informação da UFSC.

## Compilação

Use uma distribuição TeX Live com `abntex2` instalado:

```sh
latexmk -pdf main.tex
```

Também é possível compilar com Tectonic:

```sh
tectonic main.tex
```

Se estiver usando Overleaf, envie toda esta pasta e selecione `main.tex` como documento principal.

## Antes da entrega

- Preencha os nomes da banca e a data na folha de aprovação.
- Gere e inclua a ficha de identificação da obra pelo serviço da BU/UFSC.
- Confirme com a coordenação/orientador se há orientação interna mais recente do SIN/INE.
- Converta o resultado final para PDF/A antes do depósito no Repositório Institucional.

O arquivo `conteudo.tex` é a fonte principal do texto. A versão atual do protótipo usa fotografias e confirmação manual; não implementa sobreposições em tempo real. O título e o texto acadêmico ainda precisam ser revisados com o orientador para refletir o escopo atual e os resultados efetivamente medidos. As imagens das equações e o brasão foram recuperados das fontes originais.

O `main.pdf` incluído no repositório é anterior às alterações nos arquivos `.tex` e deve ser recompilado antes de ser utilizado.
