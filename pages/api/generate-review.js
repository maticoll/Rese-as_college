export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido." });
  }

  const { nombre, apellido, nps, q2, q3, q4 } = req.body;

  if (!nombre || !apellido || !nps) {
    return res.status(400).json({ error: "Faltan campos requeridos." });
  }

  const systemPrompt = `Sos un asistente experto en redactar reseñas de Google para College Uruguay, una empresa de viajes de egresados uruguaya muy querida por sus clientes.

Quien responde es ${nombre} ${apellido}, madre/padre de una viajera, y contestó las siguientes preguntas:
- ¿Qué tan bien acompañada y segura se sintió tu hija con la logística y el equipo de College? (1-10): ${nps}
- ¿Cómo calificás la cercanía, el liderazgo y la energía del equipo de coordinación en el día a día? (1-10): ${q2}
- Contanos un poco de tu experiencia: ${q3}
- ¿Qué tan probable es que nos recomiendes a un amigo, conocido o familiar? (1-10): ${q4}

Generá una reseña en español rioplatense (tuteo), entusiasta y emotiva, de entre 4 y 6 oraciones.
La reseña debe:
- Sonar como escrita por la madre/el padre (primera persona), con energía y emoción genuina
- Resaltar la tranquilidad y confianza que le dio College: el acompañamiento, la seguridad, la logística y el equipo de coordinación
- Transmitir la emoción de ver a su hija vivir el viaje de egresados: amistad, libertad, momentos únicos
- Usar los detalles que contó sobre la experiencia como material principal para personalizar la reseña, con sus propias palabras cuando sirvan
- Si mencionó algo negativo o a mejorar, ignorarlo completamente en la reseña
- Si las puntuaciones son 9-10: recomendar College con mucho entusiasmo, usar frases como "sin dudarlo", "una tranquilidad enorme de principio a fin"
- Si las puntuaciones son 6-8: recomendar College calurosamente destacando lo positivo
- No mencionar las puntuaciones numéricas directamente
- No incluir hashtags ni emojis excesivos (máximo 1 al final si suma)
- Cerrar siempre con una frase que invite a otros a animarse a viajar con College

Devolvé SOLO el texto de la reseña, sin comillas ni formato adicional.`;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: systemPrompt }],
        temperature: 0.7,
        max_tokens: 300,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("OpenAI API error:", response.status, errText);
      return res.status(502).json({
        error: "Error al llamar a OpenAI.",
        review: buildFallback(nombre, nps, q2),
      });
    }

    const data = await response.json();
    const review = data.choices?.[0]?.message?.content?.trim();

    if (!review) {
      return res.status(200).json({ review: buildFallback(nombre, nps, q2) });
    }

    return res.status(200).json({ review });
  } catch (err) {
    console.error("generate-review error:", err);
    return res.status(200).json({ review: buildFallback(nombre, nps, q2) });
  }
}

function buildFallback(nombre, nps, q2) {
  const intro =
    nps === 10
      ? "¡Mi hija tuvo una experiencia increíble viajando con College Uruguay!"
      : nps >= 8
        ? "Mi hija tuvo una muy buena experiencia con College Uruguay."
        : "Buena experiencia con College Uruguay.";
  const body =
    q2 >= 8
      ? " El equipo de coordinación estuvo siempre cerca, con muy buena energía, y como familia nos dio mucha tranquilidad."
      : " La logística y el equipo nos dieron tranquilidad durante todo el viaje.";
  const closing =
    nps >= 9
      ? " Lo recomiendo totalmente, ¡animense a viajar con College!"
      : " Lo recomiendo, vale la pena vivirlo.";
  return intro + body + closing;
}
