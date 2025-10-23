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
const dynamodb = new AWS.DynamoDB(config);
const lambda = new AWS.Lambda(config);
const apigateway = new AWS.APIGateway(config);
const iam = new AWS.IAM(config);

async function createS3Buckets() {
  console.log('Creating S3 buckets...');
  
  const buckets = [
    process.env.S3_RAW_BUCKET,
    process.env.S3_PROCESSED_BUCKET
  ];

  for (const bucket of buckets) {
    try {
      await s3.createBucket({ Bucket: bucket }).promise();
      console.log(`✓ Created bucket: ${bucket}`);
    } catch (error) {
      if (error.code === 'BucketAlreadyOwnedByYou') {
        console.log(`✓ Bucket already exists: ${bucket}`);
      } else {
        console.error(`✗ Error creating bucket ${bucket}:`, error.message);
        throw error;
      }
    }
  }
}

async function createDynamoDBTable() {
  console.log('Creating DynamoDB table...');
  
  const tableName = process.env.DYNAMODB_TABLE;
  const params = {
    TableName: tableName,
    KeySchema: [
      { AttributeName: 'pk', KeyType: 'HASH' }
    ],
    AttributeDefinitions: [
      { AttributeName: 'pk', AttributeType: 'S' }
    ],
    BillingMode: 'PAY_PER_REQUEST'
  };

  try {
    await dynamodb.createTable(params).promise();
    console.log(`✓ Created DynamoDB table: ${tableName}`);
    
    // Wait for table to be active
    console.log('Waiting for table to be active...');
    await dynamodb.waitFor('tableExists', { TableName: tableName }).promise();
    console.log('✓ Table is active');
  } catch (error) {
    if (error.code === 'ResourceInUseException') {
      console.log(`✓ DynamoDB table already exists: ${tableName}`);
    } else {
      console.error(`✗ Error creating DynamoDB table:`, error.message);
      throw error;
    }
  }
}

async function createIAMRole() {
  console.log('Creating IAM role for Lambda...');
  
  const roleName = 'file-ingestor-lambda-role';
  const trustPolicy = {
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: {
          Service: 'lambda.amazonaws.com'
        },
        Action: 'sts:AssumeRole'
      }
    ]
  };

  const policyDocument = {
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Action: [
          'logs:CreateLogGroup',
          'logs:CreateLogStream',
          'logs:PutLogEvents'
        ],
        Resource: 'arn:aws:logs:*:*:*'
      },
      {
        Effect: 'Allow',
        Action: [
          's3:GetObject',
          's3:PutObject',
          's3:DeleteObject',
          's3:ListBucket'
        ],
        Resource: [
          `arn:aws:s3:::${process.env.S3_RAW_BUCKET}`,
          `arn:aws:s3:::${process.env.S3_RAW_BUCKET}/*`,
          `arn:aws:s3:::${process.env.S3_PROCESSED_BUCKET}`,
          `arn:aws:s3:::${process.env.S3_PROCESSED_BUCKET}/*`
        ]
      },
      {
        Effect: 'Allow',
        Action: [
          'dynamodb:GetItem',
          'dynamodb:PutItem',
          'dynamodb:UpdateItem',
          'dynamodb:Query',
          'dynamodb:Scan'
        ],
        Resource: `arn:aws:dynamodb:*:*:table/${process.env.DYNAMODB_TABLE}`
      }
    ]
  };

  try {
    // Create role
    await iam.createRole({
      RoleName: roleName,
      AssumeRolePolicyDocument: JSON.stringify(trustPolicy)
    }).promise();
    console.log(`✓ Created IAM role: ${roleName}`);

    // Attach policy
    await iam.putRolePolicy({
      RoleName: roleName,
      PolicyName: 'file-ingestor-policy',
      PolicyDocument: JSON.stringify(policyDocument)
    }).promise();
    console.log(`✓ Attached policy to role: ${roleName}`);

    return `arn:aws:iam::000000000000:role/${roleName}`;
  } catch (error) {
    if (error.code === 'EntityAlreadyExists') {
      console.log(`✓ IAM role already exists: ${roleName}`);
      return `arn:aws:iam::000000000000:role/${roleName}`;
    } else {
      console.error(`✗ Error creating IAM role:`, error.message);
      throw error;
    }
  }
}

async function createLambdaFunctions(roleArn) {
  console.log('Creating Lambda functions...');
  
  // Create ingest function
  const ingestZipPath = path.join(__dirname, '../lambda-functions/ingest.zip');
  const ingestCode = fs.readFileSync(ingestZipPath);
  
  const ingestParams = {
    FunctionName: process.env.LAMBDA_INGEST_FUNCTION,
    Runtime: 'nodejs18.x',
    Role: roleArn,
    Handler: 'index.handler',
    Code: { ZipFile: ingestCode },
    Environment: {
      Variables: {
        DYNAMODB_TABLE: process.env.DYNAMODB_TABLE,
        S3_RAW_BUCKET: process.env.S3_RAW_BUCKET,
        S3_PROCESSED_BUCKET: process.env.S3_PROCESSED_BUCKET
      }
    }
  };

  try {
    await lambda.createFunction(ingestParams).promise();
    console.log(`✓ Created Lambda function: ${process.env.LAMBDA_INGEST_FUNCTION}`);
  } catch (error) {
    if (error.code === 'ResourceConflictException') {
      console.log(`✓ Lambda function already exists: ${process.env.LAMBDA_INGEST_FUNCTION}`);
    } else {
      console.error(`✗ Error creating ingest Lambda:`, error.message);
      throw error;
    }
  }

  // Create API function
  const apiZipPath = path.join(__dirname, '../lambda-functions/api.zip');
  const apiCode = fs.readFileSync(apiZipPath);
  
  const apiParams = {
    FunctionName: process.env.LAMBDA_API_FUNCTION,
    Runtime: 'nodejs18.x',
    Role: roleArn,
    Handler: 'index.handler',
    Code: { ZipFile: apiCode },
    Environment: {
      Variables: {
        DYNAMODB_TABLE: process.env.DYNAMODB_TABLE
      }
    }
  };

  try {
    await lambda.createFunction(apiParams).promise();
    console.log(`✓ Created Lambda function: ${process.env.LAMBDA_API_FUNCTION}`);
  } catch (error) {
    if (error.code === 'ResourceConflictException') {
      console.log(`✓ Lambda function already exists: ${process.env.LAMBDA_API_FUNCTION}`);
    } else {
      console.error(`✗ Error creating API Lambda:`, error.message);
      throw error;
    }
  }
}

async function setupS3Trigger() {
  console.log('Setting up S3 trigger...');
  
  // For LocalStack, we need to use the correct parameter structure
  const params = {
    Bucket: process.env.S3_RAW_BUCKET,
    NotificationConfiguration: {
      LambdaConfigurations: [
        {
          Id: 'file-ingest-trigger',
          LambdaFunctionArn: `arn:aws:lambda:${process.env.AWS_DEFAULT_REGION}:000000000000:function:${process.env.LAMBDA_INGEST_FUNCTION}`,
          Events: ['s3:ObjectCreated:*']
        }
      ]
    }
  };

  try {
    // Try the standard approach first
    await s3.putBucketNotificationConfiguration(params).promise();
    console.log('✓ S3 trigger configured');
  } catch (error) {
    console.log('⚠️ S3 trigger setup failed, continuing without trigger');
    console.log('Note: You can manually trigger the Lambda function for testing');
    // Don't throw error - continue without trigger
  }
}

async function createAPIGateway() {
  console.log('Creating API Gateway...');
  
  try {
    // Create API
    const api = await apigateway.createRestApi({
      name: process.env.API_GATEWAY_NAME,
      description: 'File Ingestor API'
    }).promise();
    
    console.log(`✓ Created API Gateway: ${api.id}`);

    // Get root resource
    const resources = await apigateway.getResources({ restApiId: api.id }).promise();
    const rootResource = resources.items.find(r => r.path === '/');

    // Create /files resource
    const filesResource = await apigateway.createResource({
      restApiId: api.id,
      parentId: rootResource.id,
      pathPart: 'files'
    }).promise();

    // Create /files/{id} resource
    const fileIdResource = await apigateway.createResource({
      restApiId: api.id,
      parentId: filesResource.id,
      pathPart: '{id}'
    }).promise();

    // Create GET method for /files
    await apigateway.putMethod({
      restApiId: api.id,
      resourceId: filesResource.id,
      httpMethod: 'GET',
      authorizationType: 'NONE'
    }).promise();

    // Create GET method for /files/{id}
    await apigateway.putMethod({
      restApiId: api.id,
      resourceId: fileIdResource.id,
      httpMethod: 'GET',
      authorizationType: 'NONE'
    }).promise();

    // Set up Lambda integration for /files
    await apigateway.putIntegration({
      restApiId: api.id,
      resourceId: filesResource.id,
      httpMethod: 'GET',
      type: 'AWS_PROXY',
      integrationHttpMethod: 'POST',
      uri: `arn:aws:apigateway:${process.env.AWS_DEFAULT_REGION}:lambda:path/2015-03-31/functions/arn:aws:lambda:${process.env.AWS_DEFAULT_REGION}:000000000000:function:${process.env.LAMBDA_API_FUNCTION}/invocations`
    }).promise();

    // Set up Lambda integration for /files/{id}
    await apigateway.putIntegration({
      restApiId: api.id,
      resourceId: fileIdResource.id,
      httpMethod: 'GET',
      type: 'AWS_PROXY',
      integrationHttpMethod: 'POST',
      uri: `arn:aws:apigateway:${process.env.AWS_DEFAULT_REGION}:lambda:path/2015-03-31/functions/arn:aws:lambda:${process.env.AWS_DEFAULT_REGION}:000000000000:function:${process.env.LAMBDA_API_FUNCTION}/invocations`
    }).promise();

    // Deploy API
    await apigateway.createDeployment({
      restApiId: api.id,
      stageName: 'prod'
    }).promise();

    console.log('✓ API Gateway configured and deployed');
    console.log(`✓ API URL: http://localhost:4566/restapis/${api.id}/prod/_user_request_/files`);

    return api.id;
  } catch (error) {
    console.error(`✗ Error creating API Gateway:`, error.message);
    throw error;
  }
}

async function main() {
  try {
    console.log('🚀 Setting up File Ingestor infrastructure...\n');
    
    await createS3Buckets();
    await createDynamoDBTable();
    const roleArn = await createIAMRole();
    await createLambdaFunctions(roleArn);
    await setupS3Trigger();
    await createAPIGateway();
    
    console.log('\n✅ Infrastructure setup completed successfully!');
    console.log('\n📋 Next steps:');
    console.log('1. Run: npm run test');
    console.log('2. Upload a file to test the pipeline');
    console.log('3. Check the API endpoints');
    
  } catch (error) {
    console.error('\n❌ Infrastructure setup failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  createS3Buckets,
  createDynamoDBTable,
  createIAMRole,
  createLambdaFunctions,
  setupS3Trigger,
  createAPIGateway
};
