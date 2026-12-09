/* ===================================================================
   CONFIGURAÇÃO DA NUVEM (Firebase)
   Cole aqui os dados do "app da Web" do seu projeto Firebase.
   Esses dados são PÚBLICOS por natureza (identificam o projeto);
   a proteção vem das regras do Firestore e do servidor.
   Deixando apiKey vazio, o sistema roda no MODO LOCAL (navegador).
   =================================================================== */
window.NUVEM_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyDAWM70pkptF-q37PS2_dC6GVqpth1G0sM',
    authDomain: 'painel-biancon.firebaseapp.com',
    projectId: 'painel-biancon',
    storageBucket: 'painel-biancon.firebasestorage.app',
    messagingSenderId: '677208178826',
    appId: '1:677208178826:web:cc7b8bd491582ff6a9ad73'
  },
  // domínio interno usado para transformar "usuário" em login do Firebase (não precisa existir)
  dominioEmail: 'equipe.ydsemijoias.app',
  // Chave PÚBLICA do Mercado Pago (Public Key). O Access Token NUNCA vai aqui — só no Netlify.
  mpPublicKey: 'APP_USR-036d0559-34d6-48df-aa58-1d1ac52b1efd'
};
window.LX_NUVEM = !!(window.NUVEM_CONFIG.firebase && window.NUVEM_CONFIG.firebase.apiKey);
