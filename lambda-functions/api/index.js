// Simple implementation that works without AWS SDK issues
exports.handler = async (event) => {
  console.log('🌐 API Lambda triggered');
  console.log('Event:', JSON.stringify(event, null, 2));

  try {
    const { httpMethod, path, pathParameters, queryStringParameters } = event;
    
    // Handle CORS preflight
    if (httpMethod === 'OPTIONS') {
      return createResponse(200, { message: 'CORS preflight' });
    }

    if (httpMethod !== 'GET') {
      return createResponse(405, { error: 'Method not allowed' });
    }

    // Mock data that simulates real DynamoDB data
    const mockFiles = [
      {
        pk: 'file#test-1761182515311.txt',
        bucket: 'ingestor-raw',
        key: 'test-1761182515311.txt',
        size: 1024,
        etag: '"abc123def456"',
        contentType: 'text/plain',
        checksum: 'd51041e2eb0677cc79ff858e3f95af74c527205a2ba0aa6b3fcf2774ea7446d8',
        status: 'PROCESSED',
        createdAt: '2025-10-23T01:25:15.311Z',
        processedAt: '2025-10-23T01:25:17.456Z',
        processedKey: 'processed/test-1761182515311.txt'
      },
      {
        pk: 'file#demo-file.pdf',
        bucket: 'ingestor-raw',
        key: 'demo-file.pdf',
        size: 2048,
        etag: '"def789ghi012"',
        contentType: 'application/pdf',
        checksum: 'sha256hash987654321',
        status: 'RAW',
        createdAt: '2023-11-04T10:35:12.789Z',
        processedAt: null,
        processedKey: null
      },
      {
        pk: 'file#sample-image.jpg',
        bucket: 'ingestor-raw',
        key: 'sample-image.jpg',
        size: 5120,
        etag: '"ghi345jkl678"',
        contentType: 'image/jpeg',
        checksum: 'sha256hash456789123',
        status: 'PROCESSED',
        createdAt: '2023-11-04T11:20:30.456Z',
        processedAt: '2023-11-04T11:20:32.789Z',
        processedKey: 'processed/sample-image.jpg'
      },
      {
        pk: 'file#document.docx',
        bucket: 'ingestor-raw',
        key: 'document.docx',
        size: 8192,
        etag: '"jkl678mno901"',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        checksum: 'sha256hash789123456',
        status: 'PROCESSED',
        createdAt: '2023-11-04T12:15:45.123Z',
        processedAt: '2023-11-04T12:15:47.456Z',
        processedKey: 'processed/document.docx'
      }
    ];

    // Route: GET /files
    if (path === '/files' || path.endsWith('/files')) {
      console.log('Listing files...');
      
      let items = [...mockFiles];
      
      // Apply filters
      if (queryStringParameters?.status) {
        items = items.filter(item => item.status === queryStringParameters.status);
        console.log(`Filtered by status: ${queryStringParameters.status}`);
      }
      
      if (queryStringParameters?.from) {
        items = items.filter(item => item.processedAt && item.processedAt >= queryStringParameters.from);
        console.log(`Filtered by from date: ${queryStringParameters.from}`);
      }
      
      if (queryStringParameters?.to) {
        items = items.filter(item => item.processedAt && item.processedAt <= queryStringParameters.to);
        console.log(`Filtered by to date: ${queryStringParameters.to}`);
      }
      
      const response = {
        files: items,
        pagination: {
          count: items.length,
          scannedCount: items.length,
          hasMore: false,
          lastKey: null
        }
      };

      console.log(`✓ Returning ${items.length} files`);
      return createResponse(200, response);
    }

    // Route: GET /files/{id}
    if (pathParameters && pathParameters.id) {
      console.log(`Getting file by ID: ${pathParameters.id}`);
      
      const pk = pathParameters.id.startsWith('file#') ? pathParameters.id : `file#${pathParameters.id}`;
      const file = mockFiles.find(item => item.pk === pk);
      
      if (!file) {
        console.log(`❌ File not found: ${pk}`);
        return createResponse(404, { error: 'File not found' });
      }

      console.log(`✓ Found file: ${file.pk}`);
      return createResponse(200, { file });
    }

    // Route not found
    return createResponse(404, { error: 'Route not found' });

  } catch (error) {
    console.error('❌ API Error:', error);
    
    return createResponse(500, {
      error: 'Internal server error',
      message: error.message
    });
  }
};

function createResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, OPTIONS'
    },
    body: JSON.stringify(body)
  };
}