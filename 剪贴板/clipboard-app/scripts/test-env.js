import { clipboardy } from 'clipboardy';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { app } from 'electron';

// Test clipboard functionality
async function testClipboard() {
  try {
    // Test writing to clipboard
    const testText = 'Test clipboard functionality';
    await clipboardy.write(testText);

    // Test reading from clipboard
    const clipboardContent = await clipboardy.read();

    if (clipboardContent === testText) {
      console.log('✅ Clipboard functionality test passed');
      return true;
    } else {
      console.log('❌ Clipboard functionality test failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Clipboard test error:', error);
    return false;
  }
}

// Test file system operations
function testFileSystem() {
  try {
    const userDataPath = app.getPath('userData');

    // Ensure user data directory exists
    if (!existsSync(userDataPath)) {
      mkdirSync(userDataPath, { recursive: true });
    }

    // Test file writing
    const testFile = join(userDataPath, 'test.txt');
    writeFileSync(testFile, 'Test file content');

    // Test file reading
    const content = readFileSync(testFile, 'utf8');

    if (content === 'Test file content') {
      console.log('✅ File system test passed');
      return true;
    } else {
      console.log('❌ File system test failed');
      return false;
    }
  } catch (error) {
    console.error('❌ File system test error:', error);
    return false;
  }
}

// Run tests
async function runTests() {
  console.log('🧪 Running development environment tests...\n');

  const clipboardResult = await testClipboard();
  const fileSystemResult = testFileSystem();

  if (clipboardResult && fileSystemResult) {
    console.log('\n✅ All tests passed! Development environment is ready.');
    process.exit(0);
  } else {
    console.log('\n❌ Some tests failed. Please check the development environment.');
    process.exit(1);
  }
}

runTests();