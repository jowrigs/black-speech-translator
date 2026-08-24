const MAX_TEXT_LENGTH = 240;

export async function POST(request: Request) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID;

  if (!apiKey || !voiceId) {
    return Response.json({ error: 'The voice gate is not configured.' }, { status: 503 });
  }

  let body: { text?: unknown };
  try {
    body = await request.json() as { text?: unknown };
  } catch {
    return Response.json({ error: 'The inscription could not be read.' }, { status: 400 });
  }

  if (typeof body.text !== 'string') {
    return Response.json({ error: 'No words were offered.' }, { status: 400 });
  }

  const text = body.text
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);

  if (!text) {
    return Response.json({ error: 'No words were offered.' }, { status: 400 });
  }

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'accept': 'audio/mpeg',
        'content-type': 'application/json',
        'xi-api-key': apiKey,
      },
      body: JSON.stringify({
        text: `[angry] [shouts] ${text}`,
        model_id: 'eleven_v3',
        voice_settings: {
          stability: 0.32,
          similarity_boost: 0.78,
          style: 0.62,
          use_speaker_boost: true,
          speed: 0.96,
        },
      }),
    },
  );

  if (!response.ok) {
    return Response.json({ error: 'The war-chief did not answer.' }, { status: 502 });
  }

  return new Response(response.body, {
    headers: {
      'cache-control': 'no-store',
      'content-type': response.headers.get('content-type') ?? 'audio/mpeg',
    },
  });
}
