import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../infrastructure/supabaseClient';
import { Helmet } from 'react-helmet-async';

const GetResultsEs = () => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
  
    const accessCode = code.trim().toLowerCase();
    console.log('[DEBUG] Fetching result with access code:', accessCode);
  
    if (!accessCode) {
      setError('Por favor, ingrese su código de acceso.');
      return;
    }
  

    try {
      console.log('[DEBUG] Querying Supabase with access code:', accessCode);
      // Public lookup via RPC (table access is restricted by RLS)
      const { data: rows, error: fetchError } = await supabase
        .rpc('get_results_for_code', { p_code: accessCode });
      const data = rows
        ? rows.map((r) => ({ customer_code: r.customer_code, file_path: r.file_path, created_at: r.uploaded_at }))
        : null;

        if (fetchError || !data || data.length === 0) {
        console.warn('[WARNING] No result found for code:', accessCode);
        setError('Código de acceso inválido o no se encontraron resultados.');
        return;
      }

      console.log('[SUCCESS] Result fetched:', data[0]);
      navigate('/my-results-page', { state: { result: data[0], accessCode } });
    } catch (err) {
      console.error('[Catch Error]', err);
      setError('Ocurrió un error inesperado. Por favor, inténtelo de nuevo.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 py-12 px-4">
      <Helmet>
        <title>Consultar Resultados de Prueba de ADN | Mile High DNA</title>
        <meta 
          name="description" 
          content="Acceda a sus resultados de prueba de ADN usando su código de acceso. Resultados confidenciales y seguros." 
        />
        <link rel="canonical" href="https://milehighdnatesting.com/es/consultar-resultados" />
        <link rel="alternate" hreflang="en" href="https://milehighdnatesting.com/get-results" />
        <link rel="alternate" hreflang="es" href="https://milehighdnatesting.com/es/consultar-resultados" />
        <link rel="alternate" hreflang="x-default" href="https://milehighdnatesting.com" />
      </Helmet>
      <div className="max-w-md mx-auto bg-white p-6 rounded-lg shadow-md">
        <h1 className="text-xl font-bold mb-4 text-gray-800">Acceda a Sus Resultados de Prueba de ADN</h1>
        <form onSubmit={handleSubmit}>
          <label className="block mb-2 text-sm font-medium text-gray-700">
            Ingrese su código de acceso:
          </label>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 mb-4"
            placeholder="Por favor, ingrese su código de acceso"
          />
          {error && (
            <div className="bg-red-100 text-red-700 p-2 mb-4 rounded">
              {error}
            </div>
          )}
          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
          >
            Ver Resultados
          </button>
        </form>
      </div>
    </div>
  );
};

export default GetResultsEs; 