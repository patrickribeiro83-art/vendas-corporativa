-- =========================================================
-- VENDASCORPORATIVA
-- MIGRAÇÃO 001 - ESTRUTURA INICIAL
-- =========================================================

-- =========================================================
-- 1. TABELA DE PERFIS DOS FUNCIONÁRIOS
-- Complementa o cadastro de usuários do Supabase Auth.
-- =========================================================

CREATE TABLE public.profiles (
    -- Mesmo identificador do usuário autenticado
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Nome completo do funcionário
    full_name TEXT NOT NULL,

    -- Perfil de acesso: administrador ou vendedor
    role TEXT NOT NULL DEFAULT 'seller'
        CHECK (role IN ('admin', 'seller')),

    -- Indica se o funcionário está ativo
    active BOOLEAN NOT NULL DEFAULT TRUE,

    -- Datas de criação e atualização
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ativa a segurança por linha na tabela
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;


-- =========================================================
-- 2. TABELA DE CLIENTES
-- O cliente será criado automaticamente quando recebermos
-- sua primeira mensagem pelo WhatsApp.
-- =========================================================

CREATE TABLE public.customers (
    -- Identificador único do cliente
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Identificador/telefone do WhatsApp
    whatsapp_id TEXT NOT NULL UNIQUE,

    -- Dados básicos do cliente
    name TEXT,
    email TEXT,

    -- Datas de criação e atualização
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Data do último contato recebido
    last_contact_at TIMESTAMPTZ
);

-- Ativa a segurança por linha na tabela
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- 3. TABELA DE OPORTUNIDADES
-- Cada oportunidade representa uma possibilidade de venda.
-- =========================================================

CREATE TABLE public.opportunities (
    -- Identificador único da oportunidade
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Cliente relacionado à oportunidade
    customer_id UUID NOT NULL REFERENCES public.customers(id),

    -- Funcionário responsável pelo atendimento
    assigned_to UUID REFERENCES public.profiles(id),

    -- Situação atual da oportunidade
    status TEXT NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'in_progress', 'won', 'lost')),

    -- Datas de criação, atribuição e encerramento
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    assigned_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,

    -- Observações internas sobre a oportunidade
    notes TEXT
);

-- Índices para melhorar as consultas do mural
CREATE INDEX idx_opportunities_customer
    ON public.opportunities(customer_id);

CREATE INDEX idx_opportunities_assigned_to
    ON public.opportunities(assigned_to);

CREATE INDEX idx_opportunities_status
    ON public.opportunities(status);

-- Ativa a segurança por linha
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;


-- =========================================================
-- 4. TABELA DE CONVERSAS
-- Cada oportunidade possui uma conversa.
-- O histórico anterior será preservado.
-- =========================================================

CREATE TABLE public.conversations (
    -- Identificador único da conversa
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Oportunidade vinculada à conversa
    opportunity_id UUID NOT NULL UNIQUE
        REFERENCES public.opportunities(id),

    -- Canal utilizado no atendimento
    channel TEXT NOT NULL DEFAULT 'whatsapp'
        CHECK (channel IN ('whatsapp')),

    -- Datas de criação e atualização
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Data da última mensagem
    last_message_at TIMESTAMPTZ
);

-- Ativa a segurança por linha
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;


-- =========================================================
-- 5. TABELA DE MENSAGENS
-- Armazena o histórico de mensagens das conversas.
-- =========================================================

CREATE TABLE public.messages (
    -- Identificador único da mensagem
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Conversa à qual a mensagem pertence
    conversation_id UUID NOT NULL
        REFERENCES public.conversations(id),

    -- Quem enviou a mensagem
    sender_type TEXT NOT NULL
        CHECK (sender_type IN ('customer', 'employee')),

    -- Funcionário responsável, quando aplicável
    sender_id UUID REFERENCES public.profiles(id),

    -- ID da mensagem no WhatsApp, evita duplicações
    whatsapp_message_id TEXT UNIQUE,

    -- Tipo de conteúdo recebido ou enviado
    message_type TEXT NOT NULL DEFAULT 'text'
        CHECK (message_type IN ('text', 'image', 'audio', 'video', 'document')),

    -- Texto e endereço de mídia, quando aplicável
    content TEXT,
    media_url TEXT,

    -- Situação de entrega da mensagem
    delivery_status TEXT NOT NULL DEFAULT 'received'
        CHECK (delivery_status IN ('received', 'sent', 'delivered', 'read', 'failed')),

    -- Data de criação
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para consultar mensagens por conversa e data
CREATE INDEX idx_messages_conversation
    ON public.messages(conversation_id);

CREATE INDEX idx_messages_created_at
    ON public.messages(created_at);

-- Ativa a segurança por linha
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- 6. FUNÇÃO PARA VERIFICAR SE O USUÁRIO É ADMINISTRADOR
-- =========================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = (SELECT auth.uid())
          AND role = 'admin'
          AND active = TRUE
    );
$$;

-- Restringe a execução da função aos usuários autenticados
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;


-- =========================================================
-- 7. FUNÇÃO PARA VERIFICAR FUNCIONÁRIO ATIVO
-- =========================================================

CREATE OR REPLACE FUNCTION public.is_active_employee()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = (SELECT auth.uid())
          AND active = TRUE
    );
$$;

-- Restringe a execução da função aos usuários autenticados
REVOKE ALL ON FUNCTION public.is_active_employee() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_employee() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_active_employee() TO authenticated;


-- =========================================================
-- 8. COMENTÁRIOS DAS FUNÇÕES
-- Documentam a finalidade de cada função no banco.
-- =========================================================

COMMENT ON FUNCTION public.is_admin() IS
'Verifica se o usuário autenticado é um administrador ativo.';

COMMENT ON FUNCTION public.is_active_employee() IS
'Verifica se o usuário autenticado possui um perfil ativo.';

-- =========================================================
-- 9. POLÍTICAS DE SEGURANÇA DA TABELA PROFILES
-- =========================================================

-- Administradores podem gerenciar todos os perfis.
CREATE POLICY "Administradores gerenciam todos os perfis"
ON public.profiles
FOR ALL
TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));

-- Vendedores podem visualizar somente o próprio perfil ativo.
CREATE POLICY "Vendedores visualizam o proprio perfil"
ON public.profiles
FOR SELECT
TO authenticated
USING (
    id = (SELECT auth.uid())
    AND active = TRUE
);


-- =========================================================
-- 10. POLÍTICAS DE SEGURANÇA DA TABELA CUSTOMERS
-- =========================================================

-- Funcionários ativos podem consultar clientes.
CREATE POLICY "Funcionarios ativos visualizam clientes"
ON public.customers
FOR SELECT
TO authenticated
USING ((SELECT public.is_active_employee()));

-- Administradores podem gerenciar todos os clientes.
CREATE POLICY "Administradores gerenciam clientes"
ON public.customers
FOR ALL
TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));


-- =========================================================
-- 11. POLÍTICAS DE SEGURANÇA DA TABELA OPPORTUNITIES
-- =========================================================

-- Funcionários ativos podem visualizar o mural de oportunidades.
CREATE POLICY "Funcionarios ativos visualizam oportunidades"
ON public.opportunities
FOR SELECT
TO authenticated
USING ((SELECT public.is_active_employee()));

-- Administradores podem gerenciar todas as oportunidades.
CREATE POLICY "Administradores gerenciam oportunidades"
ON public.opportunities
FOR ALL
TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));


-- =========================================================
-- 12. POLÍTICAS DE SEGURANÇA DA TABELA CONVERSATIONS
-- =========================================================

-- Administradores podem gerenciar todas as conversas.
CREATE POLICY "Administradores gerenciam conversas"
ON public.conversations
FOR ALL
TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));

-- Vendedores podem visualizar conversas das próprias oportunidades.
CREATE POLICY "Vendedores visualizam suas conversas"
ON public.conversations
FOR SELECT
TO authenticated
USING (
    (SELECT public.is_active_employee())
    AND EXISTS (
        SELECT 1
        FROM public.opportunities
        WHERE opportunities.id = conversations.opportunity_id
          AND opportunities.assigned_to = (SELECT auth.uid())
          AND opportunities.status = 'in_progress'
    )
);


-- =========================================================
-- 13. POLÍTICAS DE SEGURANÇA DA TABELA MESSAGES
-- =========================================================

-- Administradores podem gerenciar todas as mensagens.
CREATE POLICY "Administradores gerenciam mensagens"
ON public.messages
FOR ALL
TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));

-- Vendedores podem visualizar mensagens das próprias conversas.
CREATE POLICY "Vendedores visualizam mensagens de suas conversas"
ON public.messages
FOR SELECT
TO authenticated
USING (
    (SELECT public.is_active_employee())
    AND EXISTS (
        SELECT 1
        FROM public.conversations
        INNER JOIN public.opportunities
            ON opportunities.id = conversations.opportunity_id
        WHERE conversations.id = messages.conversation_id
          AND opportunities.assigned_to = (SELECT auth.uid())
          AND opportunities.status = 'in_progress'
    )
);

-- =========================================================
-- 14. FUNÇÃO PARA ASSUMIR UMA OPORTUNIDADE
-- Garante que apenas um vendedor consiga assumir cada
-- oportunidade disponível, evitando conflitos simultâneos.
-- =========================================================

CREATE OR REPLACE FUNCTION public.assume_opportunity(
    p_opportunity_id UUID
)
RETURNS TABLE (
    success BOOLEAN,
    message TEXT,
    opportunity_id UUID,
    assigned_to UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    -- Identificador do usuário autenticado
    v_user_id UUID;

    -- Registro da oportunidade consultada
    v_opportunity public.opportunities%ROWTYPE;
BEGIN
    v_user_id := auth.uid();

    -- Verifica se existe um usuário autenticado
    IF v_user_id IS NULL THEN
        RETURN QUERY SELECT
            FALSE,
            'Usuário não autenticado.',
            p_opportunity_id,
            NULL::UUID;
        RETURN;
    END IF;

    -- Somente vendedores ativos podem assumir oportunidades
    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = v_user_id
          AND role = 'seller'
          AND active = TRUE
    ) THEN
        RETURN QUERY SELECT
            FALSE,
            'Somente vendedores ativos podem assumir oportunidades.',
            p_opportunity_id,
            NULL::UUID;
        RETURN;
    END IF;

    -- Bloqueia o registro durante a operação
    -- para impedir que outro vendedor o assuma ao mesmo tempo.
    SELECT *
    INTO v_opportunity
    FROM public.opportunities
    WHERE id = p_opportunity_id
    FOR UPDATE;

    -- Verifica se a oportunidade existe
    IF NOT FOUND THEN
        RETURN QUERY SELECT
            FALSE,
            'Oportunidade não encontrada.',
            p_opportunity_id,
            NULL::UUID;
        RETURN;
    END IF;

    -- Verifica se ainda está disponível
    IF v_opportunity.assigned_to IS NOT NULL
       OR v_opportunity.status <> 'new' THEN
        RETURN QUERY SELECT
            FALSE,
            'Esta oportunidade já foi assumida ou não está disponível.',
            p_opportunity_id,
            v_opportunity.assigned_to;
        RETURN;
    END IF;

    -- Registra o vendedor responsável
    UPDATE public.opportunities
    SET
        assigned_to = v_user_id,
        status = 'in_progress',
        assigned_at = NOW()
    WHERE id = p_opportunity_id;

    -- Retorna a confirmação da operação
    RETURN QUERY SELECT
        TRUE,
        'Oportunidade assumida com sucesso.',
        p_opportunity_id,
        v_user_id;
END;
$$;

-- Restringe a execução aos usuários autenticados
REVOKE ALL ON FUNCTION public.assume_opportunity(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.assume_opportunity(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.assume_opportunity(UUID) TO authenticated;

-- Documenta a finalidade da função
COMMENT ON FUNCTION public.assume_opportunity(UUID) IS
'Permite que um vendedor ativo assuma atomicamente uma oportunidade disponível, impedindo atribuições simultâneas.';