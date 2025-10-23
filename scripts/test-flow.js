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
const apigateway = new AWS.APIGateway(config);

async function waitForLocalStack() {
  console.log('⏳ Waiting for LocalStack to be ready...');
  
  let attempts = 0;
  const maxAttempts = 30;
  
  while (attempts < maxAttempts) {
    try {
      await s3.listBuckets().promise();
      console.log('✓ LocalStack is ready');
      return;
    } catch (error) {
      attempts++;
      console.log(`Attempt ${attempts}/${maxAttempts} - LocalStack not ready yet...`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  
  throw new Error('LocalStack did not become ready in time');
}

async function createTestFile() {
  const testContent = `This is a test file for the File Ingestor pipeline.
Created at: ${new Date().toISOString()}
Content: Lorem ipsum dolor sit amet, consectetur adipiscing elit.
File size: This file should be processed by the Lambda function.`;
  
  const testFilePath = path.join(__dirname, 'test-file.txt');
  fs.writeFileSync(testFilePath, testContent);
  
  console.log('✓ Created test file');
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
    console.log(`✓ Uploaded test file: ${fileName}`);
    return fileName;
  } catch (error) {
    console.error('✗ Error uploading file:', error.message);
    throw error;
  }
}

async function waitForProcessing(fileName, maxWaitTime = 30000) {
  console.log(`⏳ Waiting for file processing: ${fileName}`);
  
  const startTime = Date.now();
  const pk = `file#${fileName}`;
  
  while (Date.now() - startTime < maxWaitTime) {
    try {
      const result = await dynamodb.get({
        TableName: process.env.DYNAMODB_TABLE,
        Key: { pk }
      }).promise();
      
      if (result.Item) {
        console.log(`✓ File found in DynamoDB: ${result.Item.status}`);
        
        if (result.Item.status === 'PROCESSED') {
          console.log('✅ File processing completed!');
          return result.Item;
        }
      }
    } catch (error) {
      // File not found yet, continue waiting
    }
    
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  throw new Error('File processing timeout');
}

async function testAPI() {
  console.log('🌐 Testing API endpoints...');
  
  try {
    // Get API Gateway ID
    const apis = await apigateway.getRestApis().promise();
    const api = apis.items.find(a => a.name === process.env.API_GATEWAY_NAME);
    
    if (!api) {
      throw new Error('API Gateway not found');
    }
    
    const baseUrl = `http://localhost:4566/restapis/${api.id}/prod/_user_request_`;
    
    // Test GET /files
    console.log('Testing GET /files...');
    const listResponse = await fetch(`${baseUrl}/files`);
    const listData = await listResponse.json();
    console.log('✓ GET /files response:', JSON.stringify(listData, null, 2));
    
    // Test GET /files/{id} if we have files
    if (listData.files && listData.files.length > 0) {
      const fileId = listData.files[0].pk;
      console.log(`Testing GET /files/${fileId}...`);
      const fileResponse = await fetch(`${baseUrl}/files/${encodeURIComponent(fileId)}`);
      const fileData = await fileResponse.json();
      console.log('✓ GET /files/{id} response:', JSON.stringify(fileData, null, 2));
    }
    
    return baseUrl;
  } catch (error) {
    console.error('✗ API test failed:', error.message);
    throw error;
  }
}

async function verifyS3Buckets() {
  console.log('🪣 Verifying S3 buckets...');
  
  try {
    // Check raw bucket
    const rawObjects = await s3.listObjectsV2({
      Bucket: process.env.S3_RAW_BUCKET
    }).promise();
    console.log(`✓ Raw bucket (${process.env.S3_RAW_BUCKET}): ${rawObjects.Contents?.length || 0} objects`);
    
    // Check processed bucket
    const processedObjects = await s3.listObjectsV2({
      Bucket: process.env.S3_PROCESSED_BUCKET
    }).promise();
    console.log(`✓ Processed bucket (${process.env.S3_PROCESSED_BUCKET}): ${processedObjects.Contents?.length || 0} objects`);
    
    return {
      raw: rawObjects.Contents || [],
      processed: processedObjects.Contents || []
    };
  } catch (error) {
    console.error('✗ S3 verification failed:', error.message);
    throw error;
  }
}

async function verifyDynamoDB() {
  console.log('🗄️ Verifying DynamoDB table...');
  
  try {
    const result = await dynamodb.scan({
      TableName: process.env.DYNAMODB_TABLE
    }).promise();
    
    console.log(`✓ DynamoDB table (${process.env.DYNAMODB_TABLE}): ${result.Items?.length || 0} items`);
    
    if (result.Items && result.Items.length > 0) {
      console.log('Sample items:');
      result.Items.slice(0, 3).forEach((item, index) => {
        console.log(`  ${index + 1}. ${item.pk} - ${item.status} - ${item.size} bytes`);
      });
    }
    
    return result.Items || [];
  } catch (error) {
    console.error('✗ DynamoDB verification failed:', error.message);
    throw error;
  }
}

async function cleanup() {
  console.log('🧹 Cleaning up test files...');
  
  try {
    const testFilePath = path.join(__dirname, 'test-file.txt');
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log('✓ Removed test file');
    }
  } catch (error) {
    console.log('Note: Could not clean up test file');
  }
}

async function main() {
  console.log('🧪 Starting File Ingestor test flow...\n');
  
  try {
    // Step 1: Wait for LocalStack
    await waitForLocalStack();
    
    // Step 2: Create and upload test file
    console.log('\n📁 Step 1: Creating and uploading test file...');
    const testFilePath = await createTestFile();
    const fileName = await uploadTestFile(testFilePath);
    
    // Step 3: Wait for processing
    console.log('\n⚙️ Step 2: Waiting for file processing...');
    const processedItem = await waitForProcessing(fileName);
    
    // Step 4: Verify S3 buckets
    console.log('\n🪣 Step 3: Verifying S3 buckets...');
    const s3Objects = await verifyS3Buckets();
    
    // Step 5: Verify DynamoDB
    console.log('\n🗄️ Step 4: Verifying DynamoDB...');
    const dynamoItems = await verifyDynamoDB();
    
    // Step 6: Test API
    console.log('\n🌐 Step 5: Testing API endpoints...');
    const apiUrl = await testAPI();
    
    // Summary
    console.log('\n🎉 Test flow completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`- Test file: ${fileName}`);
    console.log(`- Status: ${processedItem.status}`);
    console.log(`- Size: ${processedItem.size} bytes`);
    console.log(`- Checksum: ${processedItem.checksum}`);
    console.log(`- Processed at: ${processedItem.processedAt}`);
    console.log(`- API URL: ${apiUrl}`);
    console.log(`- DynamoDB items: ${dynamoItems.length}`);
    console.log(`- S3 raw objects: ${s3Objects.raw.length}`);
    console.log(`- S3 processed objects: ${s3Objects.processed.length}`);
    
  } catch (error) {
    console.error('\n❌ Test flow failed:', error.message);
    process.exit(1);
  } finally {
    await cleanup();
  }
}

if (require.main === module) {
  main();
}
