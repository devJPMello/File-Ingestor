const { execSync } = require('child_process');
const path = require('path');

async function main() {
  console.log('🚀 Deploying File Ingestor to LocalStack...\n');
  
  try {
    // Step 1: Start LocalStack
    console.log('Step 1: Starting LocalStack...');
    execSync('docker-compose up -d', { stdio: 'inherit' });
    console.log('✓ LocalStack started');
    
    // Wait for LocalStack to be ready
    console.log('Waiting for LocalStack to be ready...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    // Step 2: Package Lambda functions
    console.log('\nStep 2: Packaging Lambda functions...');
    execSync('node scripts/package-lambdas.js', { stdio: 'inherit' });
    console.log('✓ Lambda functions packaged');
    
    // Step 3: Setup infrastructure
    console.log('\nStep 3: Setting up infrastructure...');
    execSync('node infrastructure/setup.js', { stdio: 'inherit' });
    console.log('✓ Infrastructure setup completed');
    
    console.log('\n🎉 Deployment completed successfully!');
    console.log('\n📋 Available endpoints:');
    console.log('- S3 Raw Bucket: ingestor-raw');
    console.log('- S3 Processed Bucket: ingestor-processed');
    console.log('- DynamoDB Table: files');
    console.log('- API Gateway: Check logs for URL');
    console.log('\n🧪 Run tests: npm run test');
    
  } catch (error) {
    console.error('\n❌ Deployment failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
