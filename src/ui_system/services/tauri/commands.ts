export const Commands = {
  // persistence_system: database
  dbRead: 'db_read',
  dbCreate: 'db_create',
  dbUpdate: 'db_update',
  dbDelete: 'db_delete',

  // persistence_system: file
  fileWrite: 'file_write',
  fileRead: 'file_read',
  fileDelete: 'file_delete',

  // persistence_system: ai config
  createAiProvider: 'create_ai_provider',
  getAiProviders: 'get_ai_providers',
  updateAiProvider: 'update_ai_provider',
  deleteAiProvider: 'delete_ai_provider',
  createAiRole: 'create_ai_role',
  getAiRoles: 'get_ai_roles',
  getAiRole: 'get_ai_role',
  updateAiRole: 'update_ai_role',
  deleteAiRole: 'delete_ai_role',

  // persistence_system: chat
  createConversation: 'create_conversation',
  getConversationsByRole: 'get_conversations_by_role',
  getConversation: 'get_conversation',
  updateConversationTitle: 'update_conversation_title',
  deleteConversation: 'delete_conversation',
  getMessages: 'get_messages',
  uploadChatImage: 'upload_chat_image',
  uploadAvatar: 'upload_avatar',
  getImagePath: 'get_image_path',
  deleteChatImage: 'delete_chat_image',

  // persistence_system: keyboard shortcuts
  getAllKeyboardShortcuts: 'get_all_keyboard_shortcuts',
  updateKeyboardShortcut: 'update_keyboard_shortcut',
  isKeyCombinationUsed: 'is_key_combination_used',

  // persistence_system: templates
  getPromptTemplates: 'get_prompt_templates',
  createPromptTemplate: 'create_prompt_template',
  updatePromptTemplate: 'update_prompt_template',
  deletePromptTemplate: 'delete_prompt_template',

  // persistence_system: tool pages
  getToolPages: 'get_tool_pages',
  createToolPage: 'create_tool_page',
  updateToolPage: 'update_tool_page',
  deleteToolPage: 'delete_tool_page',

  // persistence_system: articles
  createArticle: 'create_article',
  getArticles: 'get_articles',
  getArticle: 'get_article',
  updateArticle: 'update_article',
  deleteArticle: 'delete_article',
  createAnnotation: 'create_annotation',
  getAnnotations: 'get_annotations',
  deleteAnnotation: 'delete_annotation',

  // persistence_system: question bank
  createQuestionBank: 'create_question_bank',
  getQuestionBanks: 'get_question_banks',
  getQuestionBank: 'get_question_bank',
  updateQuestionBank: 'update_question_bank',
  deleteQuestionBank: 'delete_question_bank',
  importQuestionBankFromJson: 'import_question_bank_from_json',
  createQuestion: 'create_question',
  getQuestions: 'get_questions',
  getQuestion: 'get_question',
  updateQuestion: 'update_question',
  deleteQuestion: 'delete_question',
  createQuestionAnnotation: 'create_question_annotation',
  getQuestionAnnotations: 'get_question_annotations',
  deleteQuestionAnnotation: 'delete_question_annotation',
  uploadQuestionImage: 'upload_question_image',

  // persistence_system: recursive chat
  createRecursiveConversation: 'create_recursive_conversation',
  getAllRecursiveConversations: 'get_all_recursive_conversations',
  getRecursiveConversation: 'get_recursive_conversation',
  updateRecursiveConversationTitle: 'update_recursive_conversation_title',
  deleteRecursiveConversation: 'delete_recursive_conversation',
  createRecursiveNode: 'create_recursive_node',
  getRecursiveNodes: 'get_recursive_nodes',
  getRecursiveNode: 'get_recursive_node',
  updateRecursiveNodeContent: 'update_recursive_node_content',
  updateRecursiveNodeExpanded: 'update_recursive_node_expanded',
  deleteRecursiveNode: 'delete_recursive_node',
  deleteRecursiveNodeKeepChildren: 'delete_recursive_node_keep_children',

  // request_system
  sendChatMessage: 'send_chat_message',
  sendChatMessageStream: 'send_chat_message_stream',
  sendConversationMessage: 'send_conversation_message',
  sendConversationMessageStream: 'send_conversation_message_stream',
  sendRecursiveNodeMessage: 'send_recursive_node_message',
  sendRecursiveNodeMessageStream: 'send_recursive_node_message_stream',
  getAvailableModels: 'get_available_models',
  sendDirectMessage: 'send_direct_message',
  sendDirectMessageStream: 'send_direct_message_stream',
} as const;

