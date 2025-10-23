const AWS = require('aws-sdk');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../config.env') });

// Configure AWS SDK for LocalStack
const s3 = new AWS.S3({
  endpoint: process.env.AWS_ENDPOINT_URL,
  region: process.env.AWS_DEFAULT_REGION,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  s3ForcePathStyle: true
});

async function uploadFile(filePath, key) {
  try {
    const fileContent = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);
    
    const params = {
      Bucket: process.env.S3_RAW_BUCKET,
      Key: key || fileName,
      Body: fileContent,
      ContentType: getContentType(fileName)
    };
    
    const result = await s3.upload(params).promise();
    console.log(`✅ File uploaded successfully: ${result.Location}`);
    return result;
  } catch (error) {
    console.error('❌ Error uploading file:', error.message);
    throw error;
  }
}

function getContentType(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  const contentTypes = {
    '.txt': 'text/plain',
    '.json': 'application/json',
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.csv': 'text/csv',
    '.xml': 'application/xml',
    '.zip': 'application/zip'
  };
  
  return contentTypes[ext] || 'application/octet-stream';
}

async function listFiles() {
  try {
    const result = await s3.listObjectsV2({
      Bucket: process.env.S3_RAW_BUCKET
    }).promise();
    
    console.log(`📁 Files in ${process.env.S3_RAW_BUCKET}:`);
    if (result.Contents && result.Contents.length > 0) {
      result.Contents.forEach((file, index) => {
        console.log(`  ${index + 1}. ${file.Key} (${file.Size} bytes)`);
      });
    } else {
      console.log('  No files found');
    }
    
    return result.Contents || [];
  } catch (error) {
    console.error('❌ Error listing files:', error.message);
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('📁 File Upload Example\n');
    console.log('Usage:');
    console.log('  node examples/upload-example.js <file-path> [s3-key]');
    console.log('  node examples/upload-example.js list');
    console.log('\nExamples:');
    console.log('  node examples/upload-example.js ./my-file.txt');
    console.log('  node examples/upload-example.js ./my-file.txt custom-key.txt');
    console.log('  node examples/upload-example.js list');
    return;
  }
  
  if (args[0] === 'list') {
    await listFiles();
    return;
  }
  
  const filePath = args[0];
  const s3Key = args[1];
  
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    return;
  }
  
  try {
    await uploadFile(filePath, s3Key);
    console.log('\n⏳ File will be processed by the Lambda function...');
    console.log('Check the DynamoDB table and processed S3 bucket for results.');
  } catch (error) {
    console.error('Upload failed:', error.message);
  }
}

if (require.main === module) {
  main();
}
