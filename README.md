# Claw Party Co. — site

Site para uma empresa de aluguel de máquinas de pelúcia (festas infantis, casamentos e eventos).

- `index.html` — compare as três opções de design
- `options/carnival.html` — A · Carnaval
- `options/champagne.html` — B · Champanhe
- `options/marquee.html` — C · Letreiro

O nome da empresa, os preços e os textos são exemplos.

## Configuração

Tudo fica em `js/config.js`:

| Campo | O que é |
| --- | --- |
| `whatsapp` | Número que recebe os pedidos, só dígitos com país e DDD (ex.: `5511912345678`). |
| `web3formsKey` | Chave gratuita do [Web3Forms](https://web3forms.com) para receber uma cópia por e-mail. |
| `bookedDatesUrl` | De onde vêm as datas reservadas (veja abaixo). |
| `minLeadDays` / `maxMonthsAhead` | Antecedência mínima e até quantos meses à frente dá para reservar. |

Enquanto `whatsapp` e `web3formsKey` estiverem vazios, o formulário fica em **modo de prévia**: valida os dados e mostra na tela a mensagem que seria enviada.

### Datas reservadas

Edite `data/booked-dates.json` (dá para editar direto no GitHub). As datas que estão lá agora são exemplos.

Ou use uma planilha do Google: coloque uma data por linha na coluna A (`2027-01-09` ou `09/01/2027`), vá em **Arquivo → Compartilhar → Publicar na Web → CSV** e cole o link em `bookedDatesUrl`.

### Preços

Os valores dos pacotes, horas extras e extras ficam no próprio formulário de cada página (atributos `data-price`).
