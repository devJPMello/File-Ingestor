const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function packageLambda(lambdaPath, outputPath) {
  console.log(`Packaging Lambda: ${lambdaPath}`);
  
  try {
    // Install dependencies first
    console.log(`Installing dependencies for ${lambdaPath}...`);
    execSync('npm install', { cwd: lambdaPath, stdio: 'inherit' });
    
    // Create zip file
    const zipCommand = process.platform === 'win32' 
      ? `powershell Compress-Archive -Path "${lambdaPath}\\*" -DestinationPath "${outputPath}" -Force`
      : `cd ${lambdaPath} && zip -r ${outputPath} .`;
    
    execSync(zipCommand, { stdio: 'inherit' });
    console.log(`✓ Created: ${outputPath}`);
  } catch (error) {
    console.error(`✗ Error packaging ${lambdaPath}:`, error.message);
    throw error;
  }
}

function main() {
  console.log('📦 Packaging Lambda functions...\n');
  
  const lambdaDir = path.join(__dirname, '../lambda-functions');
  const ingestPath = path.join(lambdaDir, 'ingest');
  const apiPath = path.join(lambdaDir, 'api');
  
  // Package ingest function
  packageLambda(ingestPath, path.join(lambdaDir, 'ingest.zip'));
  
  // Package API function
  packageLambda(apiPath, path.join(lambdaDir, 'api.zip'));
  
  console.log('\n✅ Lambda functions packaged successfully!');
}

if (require.main === module) {
  main();
}
