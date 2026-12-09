import { supabase } from '../infrastructure/supabaseClient';

const createAdminUser = async () => {
  const password = process.env.ADMIN_TEMP_PASSWORD;
  if (!password) {
    console.error('Set ADMIN_TEMP_PASSWORD first. Staff access is granted by inserting that user into admin_users.');
    return;
  }

  try {
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: 'admin@milehighdnatesting.com',
      password,
    });

    if (signUpError) {
      console.error('Error creating admin user:', signUpError.message);
      return;
    }

    console.log('Auth user created:', signUpData.user?.id);

    // Then, update the user's role in the database
    const { error: updateError } = await supabase
      .from('profiles')
      .upsert({
        id: signUpData.user.id,
        email: 'admin@milehighdnatesting.com',
        role: 'admin',
        full_name: 'Admin User',
        updated_at: new Date().toISOString()
      });

    if (updateError) {
      console.error('Error updating user role:', updateError);
      return;
    }

    console.log('Admin role assigned successfully');
  } catch (error) {
    console.error('Error in createAdminUser:', error);
  }
};

// Run the function
createAdminUser(); 