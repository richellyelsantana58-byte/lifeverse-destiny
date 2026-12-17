import { useState } from 'react';
import { getConsent, setConsent, type Consent } from './consent';

export type Doc = 'terms' | 'privacy' | 'cookies';

export function Legal({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const [consent, set] = useState(getConsent());
  const choose = (c: Consent) => { setConsent(c); set(c); };
  return (
    <div className="modal">
      <div className="card">
        {doc === 'terms' && <>
          <h2>Termos de uso</h2><small>Versão 2026-12 · minuta sujeita a revisão jurídica</small>
          <p>1. O jogo é destinado a maiores de 18 anos nesta fase de testes.</p>
          <p>2. Cada pessoa pode ter uma conta, com um único nascimento. O resultado é sorteado no servidor e não pode ser refeito.</p>
          <p>3. Dinheiro, propriedades e classe social são fictícios, sem valor real e sem resgate.</p>
          <p>4. É proibido trapacear, automatizar ações, explorar falhas ou assediar outras pessoas.</p>
          <p>5. A versão é experimental: regras podem mudar e dados de teste podem ser reiniciados, com aviso.</p>
        </>}
        {doc === 'privacy' && <>
          <h2>Política de privacidade</h2><small>Versão 2026-12 · minuta sujeita a revisão jurídica (LGPD)</small>
          <p><b>Coletamos:</b> e-mail, senha (guardada apenas como hash pelo Supabase), registros técnicos de acesso e os dados fictícios do personagem.</p>
          <p><b>Para quê:</b> autenticar, manter o jogo e proteger contra fraudes. Não vendemos dados nem usamos publicidade.</p>
          <p><b>Onde:</b> Supabase, região de São Paulo.</p>
          <p><b>Exclusão:</b> em Menu → Excluir conta. Apagamos login, e-mail e aceites. O personagem fictício permanece sem vínculo com você, e guardamos um código (hash) do e-mail para impedir um segundo nascimento.</p>
          <p><b>Seus direitos:</b> acesso, correção e exclusão. Contato do responsável: [a definir antes do lançamento].</p>
        </>}
        {doc === 'cookies' && <>
          <h2>Cookies e armazenamento</h2>
          <p><b>Essenciais (sempre ativos):</b> mantêm sua sessão no armazenamento do navegador.</p>
          <p><b>Preferências (opcional):</b> lembram chuva e modo leve neste aparelho.</p>
          <p>Não há cookies de publicidade ou análise.</p>
          <div className="row">
            <button className={consent === 'essential' ? 'on' : ''} onClick={() => choose('essential')}>Só essenciais</button>
            <button className={consent === 'preferences' ? 'on' : ''} onClick={() => choose('preferences')}>Aceitar preferências</button>
          </div>
        </>}
        <button onClick={onClose}>Fechar</button>
      </div>
    </div>
  );
}
