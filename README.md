# Mini E-commerce Distribuído

Sistema de e-commerce dividido em quatro microsserviços independentes, construído para estudar
tolerância a falhas em sistemas distribuídos. Inclui replicação de serviços, detecção de queda por
heartbeat, failover automático, autenticação por JWT e comunicação sobre TLS.

## Arquitetura

```
                    ┌─────────────┐
   cliente ────────▶│   gateway   │  roteamento, TLS, verificação de JWT
                    └──────┬──────┘
                           │
          ┌────────────────┼────────────────┐
          ▼                ▼                ▼
     ┌─────────┐     ┌──────────┐     ┌──────────┐
     │  users  │     │ products │     │  orders  │
     └─────────┘     └──────────┘     └──────────┘
       login e         catálogo         pedidos e
       cadastro       e estoque         checkout
```

O gateway é o único ponto de entrada: encerra o TLS, valida o token JWT e encaminha a requisição
para o serviço responsável. Os serviços de domínio não se expõem diretamente ao cliente.

## Mecanismos de tolerância a falhas

**Replicação.** Cada serviço de domínio pode subir em múltiplas réplicas. O gateway distribui as
requisições entre as instâncias saudáveis.

**Heartbeat.** As réplicas publicam sinais de vida em intervalos regulares. O gateway mantém o
registro de quem respondeu por último e marca como indisponível quem passa do limite.

**Failover.** Quando uma réplica para de responder, ela sai do conjunto de destinos válidos e o
tráfego é redirecionado para as demais, sem intervenção manual e sem derrubar a requisição em curso.

## Segurança

- Autenticação por JWT emitido pelo serviço de usuários e verificado no gateway a cada requisição.
- Comunicação sobre TLS com certificados gerados pelo script `scripts/generate-certs.js`.

## Stack

Node.js, Docker e Docker Compose. Código compartilhado entre os serviços (cliente HTTP, utilitários
de JWT, servidor base e camada de armazenamento) fica isolado no módulo `shared/`.

## Como executar

Pré-requisitos: Docker e Docker Compose.

```bash
node scripts/generate-certs.js   # gera os certificados TLS
docker compose up --build
```

O dashboard de acompanhamento dos serviços fica em `gateway/public/dashboard.html`, permitindo
visualizar o estado das réplicas e simular quedas para observar o failover.

Instruções detalhadas de execução em [README_execucao.md](README_execucao.md).

## Estrutura

```
gateway/    ponto de entrada, TLS, JWT e roteamento
users/      cadastro e autenticação
products/   catálogo e estoque
orders/     pedidos e checkout
shared/     código comum aos serviços
scripts/    geração de certificados
```

## Autor

Felipe Barros de Carvalho — [LinkedIn](https://linkedin.com/in/felipe-barros-de-carvalho)
