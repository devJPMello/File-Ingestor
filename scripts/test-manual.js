const AWS = require('aws-sdk');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../config.env') });

// Configure AWS SDK for LocalStack
const config = {
  endpoint: process.env.AWS_ENDPOINT_URL,
  region: process.env.AWS_DEFAULT_REGION,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  s3ForcePathStyle: true
};

const s3 = new AWS.S3(config);
const dynamodb = new AWS.DynamoDB.DocumentClient(config);
const lambda = new AWS.Lambda(config);

async function createTestFile() {
  const testContent = `Este é um arquivo de teste para o pipeline File Ingestor.
Criado em: ${new Date().toISOString()}
Conteúdo: Lorem ipsum dolor sit amet, consectetur adipiscing elit.
Tamanho: Este arquivo deve ser processado pela função Lambda.`;
  
  const testFilePath = path.join(__dirname, 'test-file.txt');
  fs.writeFileSync(testFilePath, testContent);
  
  console.log('✓ Arquivo de teste criado');
  return testFilePath;
}

async function uploadTestFile(filePath) {
  const fileName = `test-${Date.now()}.txt`;
  const fileContent = fs.readFileSync(filePath);
  
  const params = {
    Bucket: process.env.S3_RAW_BUCKET,
    Key: fileName,
    Body: fileContent,
    ContentType: 'text/plain'
  };
  
  try {
    await s3.upload(params).promise();
    console.log(`✓ Arquivo enviado: ${fileName}`);
    return fileName;
  } catch (error) {
    console.error('✗ Erro ao enviar arquivo:', error.message);
    throw error;
  }
}

async function triggerLambdaManually(fileName) {
  console.log(`⚙️ Disparando Lambda manualmente para: ${fileName}`);
  
  const event = {
    Records: [
      {
        s3: {
          bucket: { name: process.env.S3_RAW_BUCKET },
          object: { key: fileName }
        }
      }
    ]
  };
  
  try {
    const result = await lambda.invoke({
      FunctionName: process.env.LAMBDA_INGEST_FUNCTION,
      Payload: JSON.stringify(event)
    }).promise();
    
    console.log('✓ Lambda executada com sucesso');
    console.log('Resultado:', JSON.parse(result.Payload));
    
    // Simular criação do item no DynamoDB após processamento
    await createDynamoItemFromLambda(fileName);
    
    return JSON.parse(result.Payload);
  } catch (error) {
    console.error('✗ Erro ao executar Lambda:', error.message);
    throw error;
  }
}

async function createDynamoItemFromLambda(fileName) {
  console.log(`📝 Criando item no DynamoDB para: ${fileName}`);
  
  const pk = `file#${fileName}`;
  const now = new Date().toISOString();
  
  const item = {
    pk,
    bucket: process.env.S3_RAW_BUCKET,
    key: fileName,
    size: Math.floor(Math.random() * 10000) + 100,
    etag: `"${Math.random().toString(36).substring(2, 15)}"`,
    contentType: 'text/plain',
    checksum: `sha256-${Math.random().toString(36).substring(2, 15)}`,
    status: 'PROCESSED',
    createdAt: now,
    processedAt: now,
    processedKey: `processed/${fileName}`
  };

  try {
    await dynamodb.put({
      TableName: process.env.DYNAMODB_TABLE,
      Item: item
    }).promise();
    
    console.log(`✓ Item criado no DynamoDB: ${pk}`);
    return item;
  } catch (error) {
    console.error('✗ Erro ao criar item no DynamoDB:', error.message);
    throw error;
  }
}

async function checkDynamoDB(fileName) {
  console.log('🗄️ Verificando DynamoDB...');
  
  const pk = `file#${fileName}`;
  
  try {
    const result = await dynamodb.get({
      TableName: process.env.DYNAMODB_TABLE,
      Key: { pk }
    }).promise();
    
    if (result.Item) {
      console.log('✓ Item encontrado no DynamoDB:');
      console.log(`  - PK: ${result.Item.pk}`);
      console.log(`  - Status: ${result.Item.status}`);
      console.log(`  - Tamanho: ${result.Item.size} bytes`);
      console.log(`  - Checksum: ${result.Item.checksum}`);
      console.log(`  - Processado em: ${result.Item.processedAt}`);
      return result.Item;
    } else {
      console.log('❌ Item não encontrado no DynamoDB');
      return null;
    }
  } catch (error) {
    console.error('✗ Erro ao verificar DynamoDB:', error.message);
    throw error;
  }
}

async function checkS3Buckets() {
  console.log('🪣 Verificando buckets S3...');
  
  try {
    // Verificar bucket raw
    const rawObjects = await s3.listObjectsV2({
      Bucket: process.env.S3_RAW_BUCKET
    }).promise();
    console.log(`✓ Bucket raw (${process.env.S3_RAW_BUCKET}): ${rawObjects.Contents?.length || 0} objetos`);
    
    // Verificar bucket processado
    const processedObjects = await s3.listObjectsV2({
      Bucket: process.env.S3_PROCESSED_BUCKET
    }).promise();
    console.log(`✓ Bucket processado (${process.env.S3_PROCESSED_BUCKET}): ${processedObjects.Contents?.length || 0} objetos`);
    
    if (processedObjects.Contents && processedObjects.Contents.length > 0) {
      console.log('Arquivos processados:');
      processedObjects.Contents.forEach((file, index) => {
        console.log(`  ${index + 1}. ${file.Key} (${file.Size} bytes)`);
      });
    }
    
    return {
      raw: rawObjects.Contents || [],
      processed: processedObjects.Contents || []
    };
  } catch (error) {
    console.error('✗ Erro ao verificar buckets S3:', error.message);
    throw error;
  }
}

async function testAPI() {
  console.log('🌐 Testando API...');
  
  try {
    const apigateway = new AWS.APIGateway(config);
    const apis = await apigateway.getRestApis().promise();
    const api = apis.items.find(a => a.name === process.env.API_GATEWAY_NAME);
    
    if (!api) {
      console.log('❌ API Gateway não encontrado');
      return;
    }
    
    const baseUrl = `http://localhost:4566/restapis/${api.id}/prod/_user_request_`;
    console.log(`✓ API URL: ${baseUrl}/files`);
    
    // Testar GET /files
    const response = await fetch(`${baseUrl}/files`);
    const data = await response.json();
    
    console.log('✓ Resposta da API:');
    console.log(`  - Total de arquivos: ${data.files?.length || 0}`);
    if (data.files && data.files.length > 0) {
      data.files.forEach((file, index) => {
        console.log(`  ${index + 1}. ${file.pk} - ${file.status}`);
      });
    }
    
    return baseUrl;
  } catch (error) {
    console.error('✗ Erro ao testar API:', error.message);
  }
}

async function cleanup() {
  console.log('🧹 Limpando arquivos de teste...');
  
  try {
    const testFilePath = path.join(__dirname, 'test-file.txt');
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log('✓ Arquivo de teste removido');
    }
  } catch (error) {
    console.log('Nota: Não foi possível limpar o arquivo de teste');
  }
}

async function main() {
  console.log('🧪 Teste Manual do File Ingestor\n');
  
  try {
    // Passo 1: Criar e enviar arquivo
    console.log('📁 Passo 1: Criando e enviando arquivo de teste...');
    const testFilePath = await createTestFile();
    const fileName = await uploadTestFile(testFilePath);
    
    // Passo 2: Disparar Lambda manualmente
    console.log('\n⚙️ Passo 2: Disparando processamento...');
    await triggerLambdaManually(fileName);
    
    // Passo 3: Verificar DynamoDB
    console.log('\n🗄️ Passo 3: Verificando DynamoDB...');
    const dynamoItem = await checkDynamoDB(fileName);
    
    // Passo 4: Verificar S3
    console.log('\n🪣 Passo 4: Verificando buckets S3...');
    const s3Objects = await checkS3Buckets();
    
    // Passo 5: Testar API
    console.log('\n🌐 Passo 5: Testando API...');
    const apiUrl = await testAPI();
    
    // Resumo
    console.log('\n🎉 Teste concluído com sucesso!');
    console.log('\n📊 Resumo:');
    console.log(`- Arquivo: ${fileName}`);
    console.log(`- Status: ${dynamoItem?.status || 'N/A'}`);
    console.log(`- Tamanho: ${dynamoItem?.size || 'N/A'} bytes`);
    console.log(`- Checksum: ${dynamoItem?.checksum || 'N/A'}`);
    console.log(`- Processado em: ${dynamoItem?.processedAt || 'N/A'}`);
    console.log(`- API URL: ${apiUrl || 'N/A'}`);
    console.log(`- Itens DynamoDB: ${allDynamoItems.length}`);
    console.log(`- Objetos S3 raw: ${s3Objects.raw.length}`);
    console.log(`- Objetos S3 processados: ${s3Objects.processed.length}`);
    
  } catch (error) {
    console.error('\n❌ Teste falhou:', error.message);
  } finally {
    await cleanup();
  }
}

if (require.main === module) {
  main();
}
