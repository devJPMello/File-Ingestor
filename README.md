# File Ingestor - LocalStack

Um pipeline completo de ingestão de arquivos usando LocalStack, simulando serviços AWS (S3, Lambda, DynamoDB, API Gateway) localmente.

## 🎯 Objetivo

Construir um pipeline onde:
1. Um arquivo é enviado a um bucket S3
2. Uma Função Lambda é disparada por evento ObjectCreated, extrai metadados e grava no DynamoDB
3. A Lambda move o arquivo para um bucket "processado" e atualiza o status
4. Uma API (API Gateway + Lambda) lista/consulta os itens no DynamoDB

## 🏗️ Arquitetura

```
┌─────────────┐    ┌──────────────┐    ┌─────────────┐    ┌─────────────┐
│   Upload    │───▶│ S3 Raw Bucket│───▶│ Lambda Ingest│───▶│ DynamoDB    │
│   File      │    │              │    │             │    │             │
└─────────────┘    └──────────────┘    └─────────────┘    └─────────────┘
                                                              │
                                                              ▼
┌─────────────┐    ┌──────────────┐    ┌─────────────┐    ┌─────────────┐
│   API       │◀───│ API Gateway  │◀───│ Lambda API  │◀───│             │
│   Client    │    │              │    │             │    │             │
└─────────────┘    └──────────────┘    └─────────────┘    └─────────────┘
                                                              │
                                                              ▼
                                                   ┌─────────────┐
                                                   │ S3 Processed│
                                                   │   Bucket    │
                                                   └─────────────┘
```

## 🎬 Fluxo Visual do Sistema

### Passo 1: Deploy da Infraestrutura
![Passo 1 - Deploy](fluxo/passo1.png)
*Iniciando LocalStack e criando toda a infraestrutura (S3, DynamoDB, Lambda, API Gateway)*

### Passo 2: Upload de Arquivo
![Passo 2 - Upload](fluxo/passo2.png)
*Arquivo sendo enviado para o bucket S3 raw*

### Passo 3: Processamento pela Lambda
![Passo 3 - Lambda](fluxo/passo3.png)
*Lambda de ingestão processando o arquivo e extraindo metadados*

### Passo 4: Salvamento no DynamoDB
![Passo 4 - DynamoDB](fluxo/passo4.png)
*Metadados do arquivo sendo salvos na tabela DynamoDB*

### Passo 5: Consulta via API
![Passo 5 - API](fluxo/passo5.png)
*API Gateway retornando dados dos arquivos processados*

### Passo 6: Resultado Final
![Passo 6 - Resultado](fluxo/passo6.png)
*Sistema completo funcionando com todos os componentes integrados*

## 📋 Requisitos

- Docker e Docker Compose
- Node.js 18+ 
- npm ou yarn

## 🚀 Instalação e Execução

### 1. Clone e instale dependências

```bash
git clone <repository-url>
cd file-ingestor-localstack
npm install
```

### 2. Deploy completo (comando único)

```bash
npm run deploy
```

Este comando irá:
- Iniciar o LocalStack
- Empacotar as funções Lambda
- Criar toda a infraestrutura (S3, DynamoDB, Lambda, API Gateway)
- Configurar triggers e permissões

### 3. Testar o pipeline

```bash
npm run test
```

Este comando irá:
- Criar um arquivo de teste
- Fazer upload para o bucket S3
- Aguardar o processamento
- Verificar os resultados no DynamoDB
- Testar os endpoints da API

## 🎬 Demonstração Passo a Passo

### Executando o Fluxo Completo

Para ver o fluxo completo em ação, execute:

```bash
# 1. Deploy da infraestrutura
npm run deploy

# 2. Teste do pipeline completo
node scripts/test-manual.js
```

### 4. Comandos Únicos

```bash
# Subir tudo (deploy completo)
npm run deploy

# Derrubar tudo (limpeza completa)
npm run teardown
```

**Comando único de subida**: `npm run deploy`  
**Comando único de derrubar**: `npm run teardown`

## 🧪 Testando Manualmente

### Comandos de Teste Disponíveis

```bash
# Teste completo do pipeline
node scripts/test-manual.js

# Popular DynamoDB com dados de demonstração
node scripts/populate-dynamodb.js

# Verificar saúde do sistema
npm run health

# Interface interativa
npm run quick-start
```

### Upload de arquivo via AWS CLI

```bash
# Configurar endpoint
export AWS_ENDPOINT_URL=http://localhost:4566
export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test
export AWS_DEFAULT_REGION=us-east-1

# Fazer upload
aws s3 cp meu-arquivo.txt s3://ingestor-raw/ --endpoint-url http://localhost:4566
```

### Consultar API

```bash
# Listar todos os arquivos
curl "http://localhost:4566/restapis/{api-id}/prod/_user_request_/files"

# Filtrar por status
curl "http://localhost:4566/restapis/{api-id}/prod/_user_request_/files?status=PROCESSED"

# Buscar arquivo específico
curl "http://localhost:4566/restapis/{api-id}/prod/_user_request_/files/file%23meu-arquivo.txt"
```

### Exemplo de Upload Manual

```bash
# Criar arquivo de teste
echo "Conteúdo do arquivo de teste" > teste.txt

# Upload usando script de exemplo
node examples/upload-example.js teste.txt

# Verificar resultado na API
curl "http://localhost:4566/restapis/{api-id}/prod/_user_request_/files"
```

## 📊 Estrutura de Dados

### DynamoDB Table: `files`

| Campo | Tipo | Descrição |
|-------|------|-----------|
| pk | String | Chave primária (ex: `file#meu-arquivo.txt`) |
| bucket | String | Bucket de origem |
| key | String | Chave do objeto S3 |
| size | Number | Tamanho do arquivo em bytes |
| etag | String | ETag do objeto S3 |
| contentType | String | Tipo MIME do arquivo |
| checksum | String | Hash SHA256 calculado |
| status | String | `RAW` ou `PROCESSED` |
| createdAt | String | Data de criação (ISO 8601) |
| processedAt | String | Data de processamento (ISO 8601) |
| processedKey | String | Chave no bucket processado |

### S3 Buckets

- **ingestor-raw**: Arquivos de entrada
- **ingestor-processed**: Arquivos processados (prefixo `processed/`)

## 🔧 Configuração

As configurações estão no arquivo `config.env`:

```env
AWS_ENDPOINT_URL=http://localhost:4566
AWS_DEFAULT_REGION=us-east-1
AWS_ACCESS_KEY_ID=test
AWS_SECRET_ACCESS_KEY=test

S3_RAW_BUCKET=ingestor-raw
S3_PROCESSED_BUCKET=ingestor-processed
DYNAMODB_TABLE=files
LAMBDA_INGEST_FUNCTION=file-ingest
LAMBDA_API_FUNCTION=file-api
API_GATEWAY_NAME=file-ingestor-api
```

## 📁 Estrutura do Projeto

```
file-ingestor-localstack/
├── docker-compose.yml          # Configuração do LocalStack
├── config.env                  # Variáveis de ambiente
├── package.json               # Dependências Node.js
├── infrastructure/
│   └── setup.js               # Script de criação da infraestrutura
├── lambda-functions/
│   ├── ingest/
│   │   └── index.js           # Lambda de ingestão
│   └── api/
│       └── index.js           # Lambda da API
├── scripts/
│   ├── deploy.js              # Script de deploy
│   ├── teardown.js            # Script de limpeza
│   ├── test-flow.js           # Script de teste
│   └── package-lambdas.js     # Empacotamento das Lambdas
└── README.md                  # Este arquivo
```

## 🔍 Monitoramento

### Logs do LocalStack

```bash
docker-compose logs -f localstack
```

### Logs das Lambdas

As funções Lambda escrevem logs que podem ser visualizados no console do LocalStack ou através do AWS CLI:

```bash
aws logs describe-log-groups --endpoint-url http://localhost:4566
```

## 🐛 Troubleshooting

### LocalStack não inicia

```bash
# Verificar se a porta 4566 está livre
netstat -an | grep 4566

# Limpar containers antigos
docker-compose down -v
docker system prune -f
```

### Lambda não executa

```bash
# Verificar se o Docker está rodando
docker ps

# Verificar logs do LocalStack
docker-compose logs localstack
```

### API não responde

```bash
# Verificar se o API Gateway foi criado
aws apigateway get-rest-apis --endpoint-url http://localhost:4566

# Verificar se a Lambda da API está funcionando
aws lambda list-functions --endpoint-url http://localhost:4566
```

## 🎯 Decisões de Design

### 1. **LocalStack com Docker**
- **Decisão**: Usar LocalStack em container Docker
- **Justificativa**: Simula fielmente AWS, facilita setup, isolamento completo
- **Alternativas**: AWS SAM Local, Serverless Framework

### 2. **Lambda com Node.js**
- **Decisão**: Runtime Node.js 18.x
- **Justificativa**: Performance, integração AWS SDK, debugging fácil
- **Alternativas**: Python, Go, Java

### 3. **DynamoDB como banco principal**
- **Decisão**: DynamoDB para metadados
- **Justificativa**: Serverless, escalabilidade automática, integração nativa
- **Alternativas**: RDS, MongoDB

### 4. **API Gateway REST**
- **Decisão**: API Gateway v1 (REST)
- **Justificativa**: Simplicidade, integração Lambda, CORS nativo
- **Alternativas**: API Gateway v2 (HTTP), ALB

### 5. **Pipeline assíncrono**
- **Decisão**: S3 trigger → Lambda → DynamoDB
- **Justificativa**: Desacoplamento, tolerância a falhas, escalabilidade
- **Alternativas**: SQS, EventBridge

## 📄 Licença

MIT License - veja o arquivo LICENSE para detalhes.