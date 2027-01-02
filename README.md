# ITAPE WASH — Controle de serviços

Site em HTML, CSS e JavaScript com dados no **Supabase**, pronto para publicação no **GitHub Pages**.

## Recursos
- Cadastro de clientes e veículos (carro, moto e outros).
- Registro do serviço, data e hora de entrada e conclusão, status, valor e observações.
- Histórico com busca e filtros por período e status.
- Edição e exclusão de registros.
- PDF individual com ficha do cliente, veículo e atendimento.
- Relatório PDF por período, com relação de serviços e total financeiro.
- Serviços sincronizados no banco Supabase entre aparelhos.
- Acesso ao sistema com login de funcionário.

## Como publicar gratuitamente no GitHub Pages
1. Entre em https://github.com e crie um repositório. Exemplo: `controle-lava-rapido`.
2. Deixe o repositório como **Public** (ou confira as condições do seu plano para Pages em repositório privado).
3. Envie os arquivos do projeto, incluindo `supabase-setup.sql`, para a raiz do repositório.
4. Abra **Settings → Pages**.
5. Em **Build and deployment**, escolha **Deploy from a branch**.
6. Selecione a branch `main` e a pasta `/ (root)`, depois clique em **Save**.
7. Aguarde a publicação. O GitHub mostrará o endereço do site na área de Pages.

## Configurar o banco de dados e os acessos
1. No projeto Supabase `xupskpfwrafshdxvzjxp`, abra **SQL Editor**.
2. Execute o conteúdo de [`supabase-setup.sql`](./supabase-setup.sql) para criar a tabela `services` e ativar as políticas RLS.
3. Em **Authentication → Settings**, desative o cadastro público de usuários. A tela do app não oferece cadastro: crie cada funcionário em **Authentication → Users → Add user**.
4. Publique o site no GitHub Pages como antes. A URL e a chave `publishable` usadas pelo app são públicas por definição; nunca coloque uma chave `service_role` ou `secret` no site.

Todos os usuários autorizados compartilham os registros e podem consultar, cadastrar, editar e excluir serviços. A chave pública, sozinha, não dá acesso aos dados; o acesso depende do login e das políticas RLS. O gerador de PDF e o acesso ao Supabase usam CDNs, então exigem conexão com a internet.

Se o banco estiver vazio e este navegador tiver serviços antigos no `localStorage`, o app os importa automaticamente no primeiro login. Os dados locais originais são mantidos como cópia.

### Instalar no iPhone
Abra o endereço publicado no Safari, toque em **Compartilhar** e escolha
**Adicionar à Tela de Início**. O Safari não exibe o botão automático de
instalação usado por outros navegadores; o botão **Como instalar no iPhone**
mostra essas instruções. A instalação precisa ser feita pelo endereço HTTPS
publicado, não abrindo os arquivos diretamente.
