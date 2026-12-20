
CREATE OR REPLACE FUNCTION public.receive_whatsapp_message(
  p_whatsapp_id text,
  p_customer_name text,
  p_whatsapp_message_id text,
  p_message_type text,
  p_content text,
  p_media_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id uuid;
  v_opportunity_id uuid;
  v_conversation_id uuid;
  v_message_id uuid;
  v_duplicate boolean := false;
BEGIN
  -- Validar dados essenciais
  IF p_whatsapp_id IS NULL OR trim(p_whatsapp_id) = '' THEN
    RAISE EXCEPTION 'Número do WhatsApp obrigatório';
  END IF;

  IF p_whatsapp_message_id IS NULL OR trim(p_whatsapp_message_id) = '' THEN
    RAISE EXCEPTION 'ID da mensagem obrigatório';
  END IF;

  IF p_message_type NOT IN ('text', 'image', 'audio', 'video', 'document') THEN
    RAISE EXCEPTION 'Tipo de mensagem inválido';
  END IF;

  -- Evitar processamento simultâneo do mesmo cliente
  PERFORM pg_advisory_xact_lock(hashtext(p_whatsapp_id));

  -- Verificar se a mensagem já foi recebida
  SELECT id
  INTO v_message_id
  FROM public.messages
  WHERE whatsapp_message_id = p_whatsapp_message_id;

  IF v_message_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'duplicate', true,
      'message_id', v_message_id
    );
  END IF;

  -- Localizar ou cadastrar cliente
  INSERT INTO public.customers (
    whatsapp_id,
    name,
    last_contact_at
  )
  VALUES (
    p_whatsapp_id,
    NULLIF(trim(p_customer_name), ''),
    now()
  )
  ON CONFLICT (whatsapp_id)
  DO UPDATE SET
    name = COALESCE(
      NULLIF(trim(EXCLUDED.name), ''),
      customers.name
    ),
    last_contact_at = now(),
    updated_at = now()
  RETURNING id INTO v_customer_id;

  -- Procurar oportunidade ainda aberta
  SELECT id
  INTO v_opportunity_id
  FROM public.opportunities
  WHERE customer_id = v_customer_id
    AND status IN ('new', 'in_progress')
  ORDER BY
    CASE WHEN status = 'in_progress' THEN 0 ELSE 1 END,
    created_at DESC
  LIMIT 1;

  -- Criar oportunidade se não houver uma aberta
  IF v_opportunity_id IS NULL THEN
    INSERT INTO public.opportunities (
      customer_id,
      status
    )
    VALUES (
      v_customer_id,
      'new'
    )
    RETURNING id INTO v_opportunity_id;
  END IF;

  -- Localizar ou criar conversa
  INSERT INTO public.conversations (
    opportunity_id,
    channel,
    last_message_at
  )
  VALUES (
    v_opportunity_id,
    'whatsapp',
    now()
  )
  ON CONFLICT (opportunity_id)
  DO UPDATE SET
    last_message_at = now(),
    updated_at = now()
  RETURNING id INTO v_conversation_id;

  -- Registrar mensagem recebida
  INSERT INTO public.messages (
    conversation_id,
    sender_type,
    sender_id,
    whatsapp_message_id,
    message_type,
    content,
    media_url,
    delivery_status
  )
  VALUES (
    v_conversation_id,
    'customer',
    NULL,
    p_whatsapp_message_id,
    p_message_type,
    p_content,
    p_media_url,
    'received'
  )
  ON CONFLICT (whatsapp_message_id)
  DO NOTHING
  RETURNING id INTO v_message_id;

  -- Proteção adicional contra duplicidade
  IF v_message_id IS NULL THEN
    SELECT id
    INTO v_message_id
    FROM public.messages
    WHERE whatsapp_message_id = p_whatsapp_message_id;

    v_duplicate := true;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'duplicate', v_duplicate,
    'customer_id', v_customer_id,
    'opportunity_id', v_opportunity_id,
    'conversation_id', v_conversation_id,
    'message_id', v_message_id
  );
END;
$$;

-- Restringir a execução ao backend
REVOKE ALL ON FUNCTION public.receive_whatsapp_message(
  text, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.receive_whatsapp_message(
  text, text, text, text, text, text
) TO service_role;
