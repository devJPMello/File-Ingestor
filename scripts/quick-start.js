#!/usr/bin/env node

const { execSync } = require('child_process');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function main() {
  console.log('🚀 File Ingestor - Quick Start\n');
  
  const action = await question('Escolha uma ação:\n1. Deploy completo\n2. Testar pipeline\n3. Teardown\n4. Sair\n\nDigite o número (1-4): ');
  
  switch (action.trim()) {
    case '1':
      console.log('\n🚀 Iniciando deploy completo...\n');
      try {
        execSync('npm run deploy', { stdio: 'inherit' });
        console.log('\n✅ Deploy concluído! Execute "npm run test" para testar.');
      } catch (error) {
        console.error('\n❌ Deploy falhou:', error.message);
      }
      break;
      
    case '2':
      console.log('\n🧪 Testando pipeline...\n');
      try {
        execSync('npm run test', { stdio: 'inherit' });
        console.log('\n✅ Teste concluído!');
      } catch (error) {
        console.error('\n❌ Teste falhou:', error.message);
      }
      break;
      
    case '3':
      console.log('\n🧹 Fazendo teardown...\n');
      try {
        execSync('npm run teardown', { stdio: 'inherit' });
        console.log('\n✅ Teardown concluído!');
      } catch (error) {
        console.error('\n❌ Teardown falhou:', error.message);
      }
      break;
      
    case '4':
      console.log('\n👋 Até logo!');
      break;
      
    default:
      console.log('\n❌ Opção inválida!');
  }
  
  rl.close();
}

if (require.main === module) {
  main().catch(console.error);
}
