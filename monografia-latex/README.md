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

O arquivo `conteudo.tex` é a fonte principal do texto. A versão atual do protótipo usa fotografias e confirmação manual; não implementa sobreposições em tempo real. O título escolhido e o texto acadêmico ainda devem ser revisados com o orientador. As equações são compostas em LaTeX; o brasão e as imagens de terceiros têm suas fontes indicadas no documento.

As listagens de código do capítulo 5 e do Apêndice A são lidas diretamente dos arquivos do repositório (`\codepath` aponta para a raiz), com a numeração original das linhas. Por isso, compile a monografia dentro do repositório completo; se um arquivo citado mudar, confira as linhas indicadas no texto.

O arquivo `poker-hand-rankings.pdf` é a figura da hierarquia das mãos e precisa estar nesta pasta para a compilação.
