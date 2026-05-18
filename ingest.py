import os
import chromadb
from llama_index.core import VectorStoreIndex, SimpleDirectoryReader, StorageContext
from llama_index.vector_stores.chroma import ChromaVectorStore
from llama_index.embeddings.ollama import OllamaEmbedding

DOCS_PATH = "./docs"
CHROMA_PATH = "./chroma_db"

# Initialize embedding model
embed_model = OllamaEmbedding(model_name="nomic-embed-text")
SUPPORTED_EXTENSIONS = [".pdf", ".docx", ".pptx", ".txt"]

def ingest_documents(course: str) -> dict:
    course_path = os.path.join(DOCS_PATH, course)

    if not os.path.exists(course_path):
        return {"error": f"No folder found for course: {course}"}

    files = os.listdir(course_path)
    if not files:
        return {"error": f"No documents found in {course_path}"}

    print(f"---> Starting Ingestion for: {course}")
    
    # Initialize Chroma
    chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)
    
    # Reset collection if you want a fresh start each time you call ingest
    try:
        chroma_client.delete_collection(course)
        print(f"--- Old collection '{course}' deleted ---")
    except:
        pass

    collection = chroma_client.get_or_create_collection(course)
    vector_store = ChromaVectorStore(chroma_collection=collection)
    storage_context = StorageContext.from_defaults(vector_store=vector_store)

    # Load documents
    print(f"--- Loading files from {course_path} ---")
    documents = SimpleDirectoryReader(
        course_path,
        required_exts=SUPPORTED_EXTENSIONS
    ).load_data()

    for doc in documents:
        if "extraction_errors" in doc.metadata:
            del doc.metadata["extraction_errors"]


    # Create index and persist to disk
    print(f"--- Creating embeddings (this may take time)... ---")
    VectorStoreIndex.from_documents(
        documents,
        storage_context=storage_context,
        embed_model=embed_model,
    )

    print(f"---> Ingestion complete for {course}")
    return {
        "message": f"Successfully indexed {len(documents)} documents for course: {course}",
        "files": files
    }

def save_uploaded_file(course: str, filename: str, file_bytes: bytes) -> str:
    course_path = os.path.join(DOCS_PATH, course)
    os.makedirs(course_path, exist_ok=True)

    file_path = os.path.join(course_path, filename)
    with open(file_path, "wb") as f:
        f.write(file_bytes)

    return file_path