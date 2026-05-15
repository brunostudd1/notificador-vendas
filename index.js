const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const axios = require('axios');

const app = express();
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const PUSHOVER_API = 'https://api.pushover.net/1/messages.json';

const VENDEDORAS = {
  Karla: { userKey: process.env.PUSHOVER_USER_KEY_KARLA },
  Paula: { userKey: process.env.PUSHOVER_USER_KEY_PAULA },
};

app.post('/webhook-nuvemshop', async (req, res) => {
  try {
    const numeroPedido = req.body?.number ?? req.body?.id;

    if (!numeroPedido) {
      return res.status(400).json({ erro: 'Número do pedido não encontrado no payload.' });
    }

    // Alterna e já retorna quem deve receber — operação atômica
    const { data, error } = await supabase
      .from('controle_vendas')
      .update({
        ultima_vendedora: supabase.rpc
          ? undefined // será tratado pelo raw abaixo
          : undefined,
      })
      .eq('id', 1);

    // Usa RPC para a query atômica de alternância
    const { data: rpcData, error: rpcError } = await supabase.rpc('alternar_vendedora');

    if (rpcError) throw new Error(`Supabase RPC erro: ${rpcError.message}`);

    const vendedoraEscolhida = rpcData; // retorna 'Karla' ou 'Paula'
    const { userKey } = VENDEDORAS[vendedoraEscolhida];
    const mensagem = `Vendedora ${vendedoraEscolhida}: Pedido N #${numeroPedido} para embalar...`;

    await axios.post(PUSHOVER_API, {
      token: process.env.PUSHOVER_APP_TOKEN,
      user: userKey,
      message: mensagem,
    });

    console.log(`[OK] ${mensagem}`);
    return res.status(200).json({ vendedora: vendedoraEscolhida, pedido: numeroPedido });

  } catch (err) {
    console.error('[ERRO]', err.message);
    return res.status(500).json({ erro: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
