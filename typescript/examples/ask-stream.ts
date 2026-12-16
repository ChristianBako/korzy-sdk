import { KorzyClient } from '../src/index.js';

const client = new KorzyClient();

for await (const event of client.askStream({
  address: '2304 Hillsborough St, Raleigh, NC',
  question: 'Does this property have public water and sewer, and are there cleanup sites nearby?',
})) {
  if (event.event === 'delta') {
    process.stdout.write(event.data.text);
  } else if (event.event === 'done') {
    console.log('\n\nCitations:', event.data.citations);
    console.log('Credits spent:', event.data.credits);
  } else if (event.event === 'error') {
    console.error('\nStream error:', event.data);
  }
}
