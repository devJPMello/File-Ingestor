const { execSync } = require('child_process');

async function main() {
  console.log('🧹 Tearing down File Ingestor...\n');
  
  try {
    // Stop and remove LocalStack containers
    console.log('Stopping LocalStack...');
    execSync('docker-compose down -v', { stdio: 'inherit' });
    console.log('✓ LocalStack stopped and volumes removed');
    
    // Clean up Lambda packages
    console.log('Cleaning up Lambda packages...');
    try {
      execSync('rm -f lambda-functions/*.zip', { stdio: 'inherit' });
    } catch (error) {
      // Ignore errors on Windows
      try {
        execSync('del /f lambda-functions\\*.zip', { stdio: 'inherit' });
      } catch (winError) {
        // Ignore if files don't exist
      }
    }
    console.log('✓ Lambda packages cleaned up');
    
    console.log('\n✅ Teardown completed successfully!');
    
  } catch (error) {
    console.error('\n❌ Teardown failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
