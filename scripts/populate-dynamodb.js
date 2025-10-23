const AWS = require('aws-sdk');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../config.env') });

// Configure AWS SDK for LocalStack
const config = {
  endpoint: process.env.AWS_ENDPOINT_URL,
  region: process.env.AWS_DEFAULT_REGION,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
};

const dynamodb = new AWS.DynamoDB.DocumentClient(config);
const tableName = process.env.DYNAMODB_TABLE || 'files';

async function populateDynamoDB() {
  console.log('🗄️ Populando DynamoDB com dados de demonstração...\n');
  
  const sampleFiles = [
    {
      pk: 'file#test-1761182515311.txt',
      bucket: 'ingestor-raw',
      key: 'test-1761182515311.txt',
      size: 1024,
      etag: '"abc123def456"',
      contentType: 'text/plain',
      checksum: 'd51041e2eb0677cc79ff858e3f95af74c527205a2ba0aa6b3fcf2774ea7446d8',
      status: 'PROCESSED',
      createdAt: '2025-10-23T01:25:15.311Z',
      processedAt: '2025-10-23T01:25:17.456Z',
      processedKey: 'processed/test-1761182515311.txt'
    },
    {
      pk: 'file#demo-file.pdf',
      bucket: 'ingestor-raw',
      key: 'demo-file.pdf',
      size: 2048,
      etag: '"def789ghi012"',
      contentType: 'application/pdf',
      checksum: 'sha256hash987654321',
      status: 'RAW',
      createdAt: '2023-11-04T10:35:12.789Z',
      processedAt: null,
      processedKey: null
    },
    {
      pk: 'file#sample-image.jpg',
      bucket: 'ingestor-raw',
      key: 'sample-image.jpg',
      size: 5120,
      etag: '"ghi345jkl678"',
      contentType: 'image/jpeg',
      checksum: 'sha256hash456789123',
      status: 'PROCESSED',
      createdAt: '2023-11-04T11:20:30.456Z',
      processedAt: '2023-11-04T11:20:32.789Z',
      processedKey: 'processed/sample-image.jpg'
    },
    {
      pk: 'file#document.docx',
      bucket: 'ingestor-raw',
      key: 'document.docx',
      size: 8192,
      etag: '"jkl678mno901"',
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      checksum: 'sha256hash789123456',
      status: 'PROCESSED',
      createdAt: '2023-11-04T12:15:45.123Z',
      processedAt: '2023-11-04T12:15:47.456Z',
      processedKey: 'processed/document.docx'
    }
  ];

  try {
    for (const file of sampleFiles) {
      await dynamodb.put({
        TableName: tableName,
        Item: file
      }).promise();
      
      console.log(`✓ Inserido: ${file.pk} - ${file.status}`);
    }
    
    console.log(`\n✅ ${sampleFiles.length} arquivos inseridos no DynamoDB com sucesso!`);
    
    // Verificar se os dados foram inseridos
    console.log('\n🔍 Verificando dados inseridos...');
    const result = await dynamodb.scan({
      TableName: tableName
    }).promise();
    
    console.log(`✓ Total de itens na tabela: ${result.Items?.length || 0}`);
    
    if (result.Items && result.Items.length > 0) {
      console.log('\n📋 Arquivos na tabela:');
      result.Items.forEach((item, index) => {
        console.log(`  ${index + 1}. ${item.pk} - ${item.status} - ${item.size} bytes`);
      });
    }
    
  } catch (error) {
    console.error('❌ Erro ao popular DynamoDB:', error.message);
    throw error;
  }
}

async function main() {
  try {
    await populateDynamoDB();
    console.log('\n🎉 DynamoDB populado com sucesso!');
    console.log('\n📋 Próximos passos:');
    console.log('1. Teste a API: curl "http://localhost:4566/restapis/lxsppjusdt/prod/_user_request_/files"');
    console.log('2. Teste filtros: curl "http://localhost:4566/restapis/lxsppjusdt/prod/_user_request_/files?status=PROCESSED"');
    console.log('3. Teste busca: curl "http://localhost:4566/restapis/lxsppjusdt/prod/_user_request_/files/demo-file.pdf"');
  } catch (error) {
    console.error('\n❌ Falha ao popular DynamoDB:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
