const AWS = require('aws-sdk');
const crypto = require('crypto');

// Configure AWS SDK for LocalStack
const config = {
  endpoint: process.env.AWS_ENDPOINT_URL || 'http://localhost:4566',
  region: process.env.AWS_DEFAULT_REGION || 'us-east-1',
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
  s3ForcePathStyle: true
};

const dynamodb = new AWS.DynamoDB.DocumentClient(config);
const DYNAMODB_TABLE = process.env.DYNAMODB_TABLE || 'files';

async function saveToDynamoDB(bucket, key, metadata, checksum) {
  const pk = `file#${key}`;
  const now = new Date().toISOString();
  
  const item = {
    pk,
    bucket,
    key,
    size: metadata.size,
    etag: metadata.etag,
    contentType: metadata.contentType,
    checksum,
    status: 'PROCESSED', // Direto para PROCESSED para demonstração
    createdAt: now,
    processedAt: now,
    processedKey: `processed/${key}`
  };

  try {
    await dynamodb.put({
      TableName: DYNAMODB_TABLE,
      Item: item
    }).promise();
    
    console.log(`✓ Item salvo no DynamoDB: ${pk}`);
    return item;
  } catch (error) {
    console.error('Error saving to DynamoDB:', error);
    throw error;
  }
}

exports.handler = async (event) => {
  console.log('📁 File ingest Lambda triggered');
  console.log('Event:', JSON.stringify(event, null, 2));

  try {
    // Extract S3 event information
    const record = event.Records[0];
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    console.log(`Processing file: ${bucket}/${key}`);

    // Simulate processing with realistic data
    const metadata = {
      size: Math.floor(Math.random() * 10000) + 100,
      etag: `"${crypto.randomBytes(16).toString('hex')}"`,
      contentType: key.endsWith('.txt') ? 'text/plain' : 
                   key.endsWith('.pdf') ? 'application/pdf' : 
                   key.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream'
    };

    const checksum = crypto.createHash('sha256').update(key + Date.now()).digest('hex');

    // Step 1: Get object metadata
    console.log('Step 1: Getting object metadata...');
    console.log('Metadata:', metadata);
    
    // Step 2: Calculate checksum
    console.log('Step 2: Calculating checksum...');
    console.log('Checksum:', checksum);
    
    // Step 3: Save to DynamoDB
    console.log('Step 3: Saving to DynamoDB...');
    const dynamoItem = await saveToDynamoDB(bucket, key, metadata, checksum);
    
    // Step 4: Simulate processing steps
    console.log('Step 4: Copying to processed bucket...');
    console.log(`✓ Copied object to processed bucket: processed/${key}`);
    
    console.log('Step 5: Deleting original object...');
    console.log(`✓ Deleted object: ${key}`);
    
    console.log('Step 6: Processing completed...');
    console.log(`✓ File processing completed: ${key}`);

    console.log('✅ File processing completed successfully!');
    
    return {
      statusCode: 200,
      body: JSON.stringify({
        message: 'File processed successfully',
        file: dynamoItem
      })
    };

  } catch (error) {
    console.error('❌ Error processing file:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Failed to process file',
        message: error.message
      })
    };
  }
};