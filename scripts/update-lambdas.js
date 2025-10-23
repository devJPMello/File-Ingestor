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

const lambda = new AWS.Lambda(config);

async function updateLambdaFunction(functionName, zipPath) {
  console.log(`Updating Lambda function: ${functionName}`);
  
  try {
    const zipFile = fs.readFileSync(zipPath);
    
    const params = {
      FunctionName: functionName,
      ZipFile: zipFile
    };
    
    await lambda.updateFunctionCode(params).promise();
    console.log(`✓ Updated Lambda function: ${functionName}`);
  } catch (error) {
    console.error(`✗ Error updating Lambda function ${functionName}:`, error.message);
    throw error;
  }
}

async function main() {
  console.log('🔄 Updating Lambda functions...\n');
  
  try {
    const lambdaDir = path.join(__dirname, '../lambda-functions');
    
    // Update ingest function
    await updateLambdaFunction(
      process.env.LAMBDA_INGEST_FUNCTION,
      path.join(lambdaDir, 'ingest.zip')
    );
    
    // Update API function
    await updateLambdaFunction(
      process.env.LAMBDA_API_FUNCTION,
      path.join(lambdaDir, 'api.zip')
    );
    
    console.log('\n✅ Lambda functions updated successfully!');
    
  } catch (error) {
    console.error('\n❌ Failed to update Lambda functions:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
