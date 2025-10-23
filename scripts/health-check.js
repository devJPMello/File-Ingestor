const AWS = require('aws-sdk');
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
const dynamodb = new AWS.DynamoDB(config);
const lambda = new AWS.Lambda(config);
const apigateway = new AWS.APIGateway(config);

async function checkLocalStack() {
  try {
    await s3.listBuckets().promise();
    console.log('✅ LocalStack is running');
    return true;
  } catch (error) {
    console.log('❌ LocalStack is not running or not ready');
    return false;
  }
}

async function checkS3Buckets() {
  try {
    const buckets = [process.env.S3_RAW_BUCKET, process.env.S3_PROCESSED_BUCKET];
    
    for (const bucket of buckets) {
      try {
        await s3.headBucket({ Bucket: bucket }).promise();
        console.log(`✅ S3 bucket exists: ${bucket}`);
      } catch (error) {
        console.log(`❌ S3 bucket missing: ${bucket}`);
        return false;
      }
    }
    return true;
  } catch (error) {
    console.log('❌ Error checking S3 buckets:', error.message);
    return false;
  }
}

async function checkDynamoDB() {
  try {
    await dynamodb.describeTable({ TableName: process.env.DYNAMODB_TABLE }).promise();
    console.log(`✅ DynamoDB table exists: ${process.env.DYNAMODB_TABLE}`);
    return true;
  } catch (error) {
    console.log(`❌ DynamoDB table missing: ${process.env.DYNAMODB_TABLE}`);
    return false;
  }
}

async function checkLambdaFunctions() {
  try {
    const functions = [process.env.LAMBDA_INGEST_FUNCTION, process.env.LAMBDA_API_FUNCTION];
    
    for (const funcName of functions) {
      try {
        await lambda.getFunction({ FunctionName: funcName }).promise();
        console.log(`✅ Lambda function exists: ${funcName}`);
      } catch (error) {
        console.log(`❌ Lambda function missing: ${funcName}`);
        return false;
      }
    }
    return true;
  } catch (error) {
    console.log('❌ Error checking Lambda functions:', error.message);
    return false;
  }
}

async function checkAPIGateway() {
  try {
    const apis = await apigateway.getRestApis().promise();
    const api = apis.items.find(a => a.name === process.env.API_GATEWAY_NAME);
    
    if (api) {
      console.log(`✅ API Gateway exists: ${process.env.API_GATEWAY_NAME} (${api.id})`);
      return true;
    } else {
      console.log(`❌ API Gateway missing: ${process.env.API_GATEWAY_NAME}`);
      return false;
    }
  } catch (error) {
    console.log('❌ Error checking API Gateway:', error.message);
    return false;
  }
}

async function main() {
  console.log('🏥 File Ingestor Health Check\n');
  
  const checks = [
    { name: 'LocalStack', fn: checkLocalStack },
    { name: 'S3 Buckets', fn: checkS3Buckets },
    { name: 'DynamoDB', fn: checkDynamoDB },
    { name: 'Lambda Functions', fn: checkLambdaFunctions },
    { name: 'API Gateway', fn: checkAPIGateway }
  ];
  
  let allHealthy = true;
  
  for (const check of checks) {
    console.log(`\n🔍 Checking ${check.name}...`);
    const isHealthy = await check.fn();
    if (!isHealthy) {
      allHealthy = false;
    }
  }
  
  console.log('\n' + '='.repeat(50));
  
  if (allHealthy) {
    console.log('🎉 All systems are healthy!');
    console.log('\n📋 Quick commands:');
    console.log('- Test pipeline: npm run test');
    console.log('- Upload file: aws s3 cp file.txt s3://ingestor-raw/ --endpoint-url http://localhost:4566');
    console.log('- List files: curl "http://localhost:4566/restapis/{api-id}/prod/_user_request_/files"');
  } else {
    console.log('⚠️  Some systems are not healthy. Run "npm run deploy" to fix.');
  }
}

if (require.main === module) {
  main().catch(console.error);
}
