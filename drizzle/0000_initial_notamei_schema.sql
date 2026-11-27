CREATE TABLE "audit_logs" (
	"pk" serial PRIMARY KEY NOT NULL,
	"external_id" text NOT NULL,
	"user_id" integer NOT NULL,
	"owner_id" text NOT NULL,
	"acao" text NOT NULL,
	"recurso" text NOT NULL,
	"detalhes" text DEFAULT '' NOT NULL,
	"ambiente" text DEFAULT 'homologacao' NOT NULL,
	"criado_em" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_items" (
	"pk" serial PRIMARY KEY NOT NULL,
	"external_id" text NOT NULL,
	"user_id" integer NOT NULL,
	"owner_id" text NOT NULL,
	"tipo_item" text DEFAULT 'servico' NOT NULL,
	"titulo" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"valor_padrao" double precision DEFAULT 0 NOT NULL,
	"cnae_relacionado" text DEFAULT '' NOT NULL,
	"codigo_lc116" text DEFAULT '' NOT NULL,
	"codigo_nbs" text DEFAULT '' NOT NULL,
	"codigo_ncm" text DEFAULT '' NOT NULL,
	"cfop" text DEFAULT '' NOT NULL,
	"csosn" text DEFAULT '' NOT NULL,
	"aliquota_iss" double precision DEFAULT 2 NOT NULL,
	"c_ind_op_sugerido" text DEFAULT '100301' NOT NULL,
	"c_class_trib_sugerido" text DEFAULT '000001' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"pk" serial PRIMARY KEY NOT NULL,
	"external_id" text NOT NULL,
	"user_id" integer NOT NULL,
	"owner_id" text NOT NULL,
	"tipo_documento" text NOT NULL,
	"documento" text NOT NULL,
	"nome_razao_social" text NOT NULL,
	"nome_fantasia" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"telefone" text DEFAULT '' NOT NULL,
	"cep" text DEFAULT '' NOT NULL,
	"logradouro" text DEFAULT '' NOT NULL,
	"numero" text DEFAULT '' NOT NULL,
	"complemento" text DEFAULT '' NOT NULL,
	"bairro" text DEFAULT '' NOT NULL,
	"municipio" text DEFAULT '' NOT NULL,
	"uf" text DEFAULT '' NOT NULL,
	"codigo_municipio_ibge" text DEFAULT '' NOT NULL,
	"ultimo_servico_descricao" text DEFAULT '' NOT NULL,
	"ultimo_codigo_lc116" text DEFAULT '' NOT NULL,
	"ultimo_valor" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "das_guides" (
	"pk" serial PRIMARY KEY NOT NULL,
	"external_id" text NOT NULL,
	"user_id" integer NOT NULL,
	"owner_id" text NOT NULL,
	"competencia" text NOT NULL,
	"ano" integer NOT NULL,
	"mes" integer NOT NULL,
	"valor" double precision DEFAULT 0 NOT NULL,
	"vencimento" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"data_pagamento" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"pk" serial PRIMARY KEY NOT NULL,
	"external_id" text NOT NULL,
	"user_id" integer NOT NULL,
	"owner_id" text NOT NULL,
	"numero_nfse" integer DEFAULT 0 NOT NULL,
	"serie_dps" text DEFAULT '1' NOT NULL,
	"numero_dps" integer DEFAULT 1 NOT NULL,
	"chave_acesso" text DEFAULT '' NOT NULL,
	"codigo_verificacao" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"tipo_documento_fiscal" text DEFAULT 'NFSe' NOT NULL,
	"ambiente" text DEFAULT 'homologacao' NOT NULL,
	"provedor_fiscal" text DEFAULT 'sandbox_homologacao' NOT NULL,
	"competencia" text NOT NULL,
	"data_emissao" text NOT NULL,
	"tomador_id" text DEFAULT '' NOT NULL,
	"tomador_tipo_doc" text NOT NULL,
	"tomador_documento" text NOT NULL,
	"tomador_nome" text NOT NULL,
	"tomador_email" text DEFAULT '' NOT NULL,
	"tomador_endereco" text DEFAULT '' NOT NULL,
	"tomador_municipio" text DEFAULT '' NOT NULL,
	"tomador_uf" text DEFAULT '' NOT NULL,
	"codigo_lc116" text NOT NULL,
	"codigo_nbs" text DEFAULT '' NOT NULL,
	"atividade_titulo" text DEFAULT '' NOT NULL,
	"discriminacao" text NOT NULL,
	"valor_servicos" double precision DEFAULT 0 NOT NULL,
	"desconto_incondicionado" double precision DEFAULT 0 NOT NULL,
	"aliquota_iss" double precision DEFAULT 0 NOT NULL,
	"iss_retido" boolean DEFAULT false NOT NULL,
	"inss_retido" boolean DEFAULT false NOT NULL,
	"valor_iss_retido" double precision DEFAULT 0 NOT NULL,
	"valor_inss_retido" double precision DEFAULT 0 NOT NULL,
	"valor_liquido" double precision DEFAULT 0 NOT NULL,
	"ibs_cbs_modo" text DEFAULT 'dispensado_mei' NOT NULL,
	"fin_nfse" text DEFAULT '0' NOT NULL,
	"c_ind_op" text DEFAULT '100301' NOT NULL,
	"cst_ibs_cbs" text DEFAULT '410' NOT NULL,
	"c_class_trib" text DEFAULT '410001' NOT NULL,
	"aliquota_ibs" double precision DEFAULT 0 NOT NULL,
	"aliquota_cbs" double precision DEFAULT 0 NOT NULL,
	"valor_ibs" double precision DEFAULT 0 NOT NULL,
	"valor_cbs" double precision DEFAULT 0 NOT NULL,
	"erro_codigo" text DEFAULT '' NOT NULL,
	"erro_mensagem_original" text DEFAULT '' NOT NULL,
	"erro_traduzido" text DEFAULT '' NOT NULL,
	"erro_sugestao" text DEFAULT '' NOT NULL,
	"xml_retencao_ate" text DEFAULT '' NOT NULL,
	"xml_hash_sha256" text DEFAULT '' NOT NULL,
	"cancelamento_motivo" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mei_profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"owner_id" text NOT NULL,
	"cnpj" text NOT NULL,
	"razao_social" text NOT NULL,
	"nome_fantasia" text DEFAULT '' NOT NULL,
	"inscricao_municipal" text DEFAULT '' NOT NULL,
	"cnae_principal" text DEFAULT '' NOT NULL,
	"atividade_descricao" text DEFAULT '' NOT NULL,
	"municipio" text NOT NULL,
	"uf" text NOT NULL,
	"codigo_municipio_ibge" text DEFAULT '3550308' NOT NULL,
	"cep" text DEFAULT '' NOT NULL,
	"logradouro" text DEFAULT '' NOT NULL,
	"numero" text DEFAULT '' NOT NULL,
	"bairro" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"telefone" text DEFAULT '' NOT NULL,
	"enquadramento" text DEFAULT 'servicos' NOT NULL,
	"mes_abertura_ano" integer DEFAULT 1 NOT NULL,
	"proximo_numero_nfse" integer DEFAULT 1 NOT NULL,
	"fiscal_ambiente" text DEFAULT 'homologacao' NOT NULL,
	"fiscal_provedor" text DEFAULT 'sandbox_homologacao' NOT NULL,
	"certificado_a1_configurado" boolean DEFAULT false NOT NULL,
	"certificado_a1_titular" text DEFAULT '' NOT NULL,
	"certificado_a1_validade" text DEFAULT '' NOT NULL,
	"lgpd_consentimento_em" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mei_profiles_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "mei_profiles_owner_id_unique" UNIQUE("owner_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_uid_unique" UNIQUE("uid")
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_items" ADD CONSTRAINT "catalog_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "das_guides" ADD CONSTRAINT "das_guides_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mei_profiles" ADD CONSTRAINT "mei_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "audit_logs_owner_ext_idx" ON "audit_logs" USING btree ("owner_id","external_id");--> statement-breakpoint
CREATE INDEX "audit_logs_owner_idx" ON "audit_logs" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_items_owner_ext_idx" ON "catalog_items" USING btree ("owner_id","external_id");--> statement-breakpoint
CREATE INDEX "catalog_items_owner_idx" ON "catalog_items" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "clients_owner_ext_idx" ON "clients" USING btree ("owner_id","external_id");--> statement-breakpoint
CREATE INDEX "clients_owner_idx" ON "clients" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "das_guides_owner_ext_idx" ON "das_guides" USING btree ("owner_id","external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "das_guides_owner_comp_idx" ON "das_guides" USING btree ("owner_id","competencia");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_owner_ext_idx" ON "invoices" USING btree ("owner_id","external_id");--> statement-breakpoint
CREATE INDEX "invoices_owner_idx" ON "invoices" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "invoices_owner_comp_idx" ON "invoices" USING btree ("owner_id","competencia");